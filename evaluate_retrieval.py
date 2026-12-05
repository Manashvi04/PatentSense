"""Evaluate TF-IDF and weighted Sentence-BERT rankings from CSV inputs.

Usage:
  python evaluate_retrieval.py patents.csv queries.csv labels.csv [--k 1 3 5]

Required CSV columns:
  patents: id,title,abstract,description
  queries: qid,title,abstract,description
  labels: qid,patent_id,relevance (0, 1, or 2; missing pairs are non-relevant)

The script computes retrieval metrics; it does not create or validate relevance labels.
"""
import argparse
import csv
import math
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

FIELDS = ("title", "abstract", "description")
WEIGHTS = {"title": 0.20, "abstract": 0.40, "description": 0.40}


def read_csv(path, required):
    with open(path, newline="", encoding="utf-8-sig") as stream:
        reader = csv.DictReader(stream)
        missing = set(required) - set(reader.fieldnames or ())
        if missing:
            raise ValueError(f"{path}: missing columns {sorted(missing)}")
        rows = list(reader)
    if not rows:
        raise ValueError(f"{path}: no rows")
    return rows


def field(row, name):
    return str(row.get(name) or "")


def text(row):
    return " ".join(field(row, name) for name in FIELDS)


def rank_tfidf(patents, queries):
    vectorizer = TfidfVectorizer(stop_words="english", sublinear_tf=True)
    corpus = vectorizer.fit_transform([text(row) for row in patents])
    query_vectors = vectorizer.transform([text(row) for row in queries])
    return cosine_similarity(query_vectors, corpus)


def rank_sbert(patents, queries, model_name="all-MiniLM-L6-v2"):
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(model_name, local_files_only=True)
    print(f"SBERT model={model_name}; embedding_dimension={model.get_embedding_dimension()}")
    scores = np.zeros((len(queries), len(patents)), dtype=np.float32)
    for name, weight in WEIGHTS.items():
        patent_embeddings = model.encode(
            [field(row, name) for row in patents], normalize_embeddings=True,
            convert_to_numpy=True,
        )
        query_embeddings = model.encode(
            [field(row, name) for row in queries], normalize_embeddings=True,
            convert_to_numpy=True,
        )
        scores += weight * (query_embeddings @ patent_embeddings.T)
    return scores


def metric_summary(similarities, patents, queries, labels, ks):
    patent_ids = [str(row["id"]) for row in patents]
    label_map = {(str(row["qid"]), str(row["patent_id"])): int(row["relevance"]) for row in labels}
    values = {f"P@{k}": [] for k in ks}
    values.update({f"R@{k}": [] for k in ks})
    values.update({f"nDCG@{k}": [] for k in ks})
    reciprocal_ranks = []
    eligible = 0

    for qi, query in enumerate(queries):
        qid = str(query["qid"])
        relevance = [label_map.get((qid, patent_id), 0) for patent_id in patent_ids]
        relevant_count = sum(value > 0 for value in relevance)
        if relevant_count == 0:
            continue
        eligible += 1
        order = np.argsort(-similarities[qi], kind="stable")
        ranked = [relevance[index] for index in order]
        first_rank = next((i + 1 for i, rel in enumerate(ranked) if rel > 0), None)
        reciprocal_ranks.append(1 / first_rank if first_rank else 0.0)

        for k in ks:
            top = ranked[:k]
            hits = sum(rel > 0 for rel in top)
            values[f"P@{k}"].append(hits / k)
            values[f"R@{k}"].append(hits / relevant_count)
            dcg = sum((2 ** rel - 1) / math.log2(rank + 2) for rank, rel in enumerate(top))
            ideal = sorted(relevance, reverse=True)[:k]
            idcg = sum((2 ** rel - 1) / math.log2(rank + 2) for rank, rel in enumerate(ideal))
            values[f"nDCG@{k}"].append(dcg / idcg if idcg else 0.0)

    result = {name: float(np.mean(items)) if items else float("nan") for name, items in values.items()}
    result["MRR"] = float(np.mean(reciprocal_ranks)) if reciprocal_ranks else float("nan")
    result["queries"] = eligible
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("patents")
    parser.add_argument("queries")
    parser.add_argument("labels")
    parser.add_argument("--k", type=int, nargs="+", default=[1, 3, 5])
    parser.add_argument("--output", help="Optional CSV output path")
    args = parser.parse_args()
    if any(k < 1 for k in args.k):
        parser.error("all K values must be positive")

    patents = read_csv(args.patents, ("id", *FIELDS))
    queries = read_csv(args.queries, ("qid", *FIELDS))
    labels = read_csv(args.labels, ("qid", "patent_id", "relevance"))
    if len({str(row["id"]) for row in patents}) != len(patents):
        parser.error("patent IDs must be unique")
    if any(int(row["relevance"]) not in (0, 1, 2) for row in labels):
        parser.error("relevance labels must be 0, 1, or 2")

    output = {
        "TF-IDF keyword baseline": metric_summary(rank_tfidf(patents, queries), patents, queries, labels, args.k)
    }
    try:
        output["PatentSense (Sentence-BERT, weighted fields)"] = metric_summary(
            rank_sbert(patents, queries), patents, queries, labels, args.k
        )
    except Exception as error:
        print(f"SBERT run skipped: {error}")

    columns = [f"P@{k}" for k in args.k] + [f"R@{k}" for k in args.k]
    columns += [f"nDCG@{k}" for k in args.k] + ["MRR", "queries"]
    print("Method," + ",".join(columns))
    for method, metrics in output.items():
        print(method + "," + ",".join(
            str(metrics[column]) if column == "queries" else f"{metrics[column]:.3f}"
            for column in columns
        ))
    if args.output:
        with open(args.output, "w", newline="", encoding="utf-8") as stream:
            writer = csv.writer(stream)
            writer.writerow(["Method", *columns])
            for method, metrics in output.items():
                writer.writerow([method, *[metrics[column] for column in columns]])


if __name__ == "__main__":
    main()
