"""Create an explicitly synthetic retrieval smoke-test set from local seed patents.

These constructed queries/labels are circular sanity-check data, not human relevance
judgments and must not be presented as a valid PatentSense benchmark.
"""
import csv
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(__file__).resolve().parent / "synthetic-evaluation"
DB = ROOT / "PatentSense" / "server" / "db" / "patentsense.db"

QUERIES = [
    ("q01", "Context-aware transformer for legal document analysis", "Neural text model that reads clauses, classifies provisions, and detects unusual wording in contracts.", "Paragraph embeddings and self-attention compare legal language with standard templates."),
    ("q02", "Wearable optical glucose monitor", "Non-invasive wrist sensor estimates blood sugar by shining several wavelengths into tissue and measuring reflected light.", "A photodiode array and signal filtering feed a calibrated model for continuous glucose estimation."),
    ("q03", "Textured perovskite silicon tandem photovoltaic cell", "A stacked solar device places a perovskite top absorber above silicon and uses a textured connecting layer to trap light.", "The interface reduces reflection and improves optical capture across both sub-cells."),
    ("q04", "Blockchain identity and access control for IoT devices", "Connected sensors use public-key identities registered on a distributed ledger, with smart contracts checking access requests.", "A proof-of-authority network coordinates authorization without a central broker."),
    ("q05", "Soft pneumatic robot gripper with tactile feedback", "Flexible elastomer fingers inflate to grasp delicate objects while fingertip sensors measure contact pressure.", "A feedback controller adjusts air pressure to prevent both slipping and crushing."),
    ("q06", "Drone localization without GPS using camera and inertial sensing", "An aerial robot combines image motion with gyroscope and accelerometer measurements to estimate its position indoors.", "An extended Kalman filter supports visual inertial navigation and obstacle mapping."),
    ("q07", "Bidirectional charging coordination for electric vehicles", "A fleet controller schedules grid charging and discharge from demand, electricity price, and driver departure time.", "Optimization limits battery cycling depth to reduce degradation while supporting grid balancing."),
    ("q08", "Localized CRISPR gene editing vector", "A tissue-targeted delivery particle carries Cas9 and guide RNA to edit a selected genomic locus while reducing off-target activity.", "Promoter control and targeted lipid nanoparticles restrict where the editing components are activated."),
    ("q09", "Synthetic high-resolution medical images for model training", "A generative adversarial network creates MRI or CT examples to augment scarce annotated clinical images.", "A multiscale discriminator and structural similarity loss preserve anatomical detail."),
    ("q10", "Edge autoencoder for industrial equipment anomaly alerts", "A local sensor node monitors vibration, heat, and sound; reconstruction error signals abnormal machine behavior.", "The lightweight model flags maintenance events without continuously sending raw streams to a cloud."),
]


def write_csv(path, header, rows):
    with open(path, "w", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(header)
        writer.writerows(rows)


OUT.mkdir(parents=True, exist_ok=True)
connection = sqlite3.connect(f"file:{DB.as_posix()}?mode=ro", uri=True)
patents = connection.execute(
    "SELECT id,title,abstract,description FROM patents ORDER BY id"
).fetchall()
connection.close()
if len(patents) != len(QUERIES):
    raise SystemExit(f"Expected the current 10-row demo seed, found {len(patents)} records.")

write_csv(OUT / "patents.csv", ("id", "title", "abstract", "description"), patents)
write_csv(OUT / "queries.csv", ("qid", "title", "abstract", "description"), QUERIES)
write_csv(
    OUT / "labels.csv", ("qid", "patent_id", "relevance"),
    [(query[0], patent[0], 2) for query, patent in zip(QUERIES, patents)],
)
print(f"Wrote synthetic smoke-test inputs to {OUT}")
