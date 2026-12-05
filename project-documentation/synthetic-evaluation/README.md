# Synthetic retrieval smoke test (not a benchmark)

These CSVs were generated from the local ten-row SQLite demo corpus. Each hand-written synthetic query was created to describe the seed record at the same row position, and that record was assigned relevance 2. The query and label are therefore constructed together; there are no independent human judgments. Results are useful only to exercise metric code and compare a tiny, biased smoke test. **Do not report them as model accuracy, unbiased retrieval quality, or evidence that PatentSense outperforms a baseline.**

The corpus itself has unverified patent provenance. Replace these inputs with a sourced corpus, independently authored queries, and assessor-reviewed relevance labels before academic retrieval evaluation.

Run from repository root:

```powershell
python project-documentation/generate_synthetic_eval_inputs.py
PatentSense/ai_service/.venv/Scripts/python.exe evaluate_retrieval.py project-documentation/synthetic-evaluation/patents.csv project-documentation/synthetic-evaluation/queries.csv project-documentation/synthetic-evaluation/labels.csv --k 3 5 --output project-documentation/synthetic-evaluation/results.csv
```
