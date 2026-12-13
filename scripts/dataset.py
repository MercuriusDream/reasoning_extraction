"""Build the public measurement tables locally. No network or external dependencies."""

import argparse
import csv
import json
import math
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def count(value, maximum=None):
    require(type(value) is int and value >= 0 and (maximum is None or value <= maximum),
            "Count outside its denominator")
    return value


def number(value):
    require(type(value) in (float, int) and math.isfinite(value) and value >= 0,
            "Expected a finite nonnegative measurement")
    return value


def history_tables(history, language):
    runs = language["runs"]
    require(set(runs) == {"001", "002", "003", "005"}, "Unexpected language runs")
    require([h["id"] for h in history] == [f"00{i}" for i in range(1, 6)], "Expected 001–005")
    window, test = count(language["targets_per_window"]), count(language["shared_test_targets"])
    require(window > 0 and test > 0, "Missing language denominators")
    experiments, results = [], []
    for h in history:
        key = h["id"]
        experiment = "foundation-" + key  # Keep leading zeros in CSV readers.
        row = [experiment, h["title"]]
        if key in runs:
            r = runs[key]
            updates, batch = count(r["updates"]), count(r["batch"])
            targets = count(r["targets"])
            require(targets == updates * batch * window > 0, "Language target mismatch")
            require(r["inherited"] is (key != "001"), "Unexpected base lineage")
            row += [updates, batch, window, targets, test, number(r["test_nats_per_target"]), r["inherited"]]
        else:
            row += [None] * 7
        experiments.append(row)

        # The history cards report percentages, rounded losses and fractions, not raw trials.
        # Token and task denominators below come from the accompanying public paragraphs.
        for label, text in h["stats"]:
            metric = label.lower().replace(" + ", " and ").replace(" ", "_")
            if label == "Training targets":
                require(text == f"{runs[key]['targets']:,}", "History target mismatch")
            elif label in ("Question loss", "Answer loss"):
                tokens = 71985 if label == "Answer loss" else None
                require(text.endswith(" nats/token"), "Unexpected loss unit")
                results.append((experiment, metric, number(float(text.split()[0])), "nats_per_token", tokens, "tokens"))
            elif text.endswith("%"):
                pct = number(float(text[:-1]))
                require(pct <= 100, "Invalid percentage")
                results.append((experiment, metric, pct, "percent", 2048, "prompts" if key == "003" else "cards"))
            elif label == "Copies before / after":
                before, after, total = map(int, re.fullmatch(r"(\d+) / (\d+) of (\d+)", text).groups())
                for variant, value in (("ordinary", before), ("reworded", after)):
                    results.append((experiment, "exact_copy_" + variant, count(value, total), "count", total, "answers"))
            else:
                value, total = map(int, re.fullmatch(r"(\d+) / (\d+)(?: pairs)?", text).groups())
                unit = {"002": "pairs", "003": "cases", "005": "interviews"}[key]
                results.append((experiment, metric, count(value, total), "count", total, unit))
    return experiments, results


def coverage(corpus, field):
    data = corpus[field]
    total, distinct = count(corpus["release"]["interviews"]), count(data["distinct_codes"])
    top = data["top"]
    require(len(top) == 10 and distinct > len(top), "Invalid coverage buckets")
    pattern = "[A-Z]{2}" if field == "countries" else "[a-z]{2}"
    require(all(re.fullmatch(pattern, code) for code in top), "Invalid public code")
    rows = [(code, 1, count(n), total) for code, n in sorted(top.items(), key=lambda item: (-item[1], item[0]))]
    rows.append(("other", distinct - len(top), count(data["other_codes_total"]), total))
    if field == "countries":
        rows.append(("missing", 0, count(data["missing"]), total))
    require(sum(r[2] for r in rows) == total, "Coverage does not sum to the release")
    return rows


def validation_rows(losses, training):
    stages = training["foundation_005"]["stages"]
    charts = losses["charts"]
    require([c["id"] for c in charts] == ["pretrain", "mid", "sft", "dpo"], "Unexpected loss stages")
    rows = []
    for chart in charts:
        name, points = chart["id"], chart["points"]
        stage = stages[name]
        metric = "logistic loss" if name == "dpo" else "cross-entropy"
        require(chart["metric"] == metric, "Unexpected validation metric")
        steps = [count(step) for step, loss in points]
        require(steps == sorted(set(steps)) and steps[0] == 0 and steps[-1] == stage["steps"], "Invalid stage steps")
        best = min(points, key=lambda p: p[1])[0]
        require(best == chart["selected_step"] == stage["best_step"], "Expected first validation minimum")
        if name == "pretrain":
            run = training["language"]["runs"]["005"]
            require(steps[-1] == run["updates"] and chart["test"] == run["test_nats_per_target"], "Pretrain mismatch")
        for step, loss in points:
            rows.append((name, step, metric, number(loss), step == best,
                         number(chart["test"]) if step == best else None,
                         number(stage["seconds"]) if step == best else None))
    return rows


def development_rows(dev):
    plain, varied = count(dev["plain_pairs"]), count(dev["varied_pairs"])
    limits = number(dev["max_language_kl"]), number(dev["max_summary_kl"])
    runs = dev["runs"]
    require(set(runs) == {"plain-control", "tight-kl", "main"}, "Unexpected development runs")
    rows = []
    for name in ("plain-control", "tight-kl", "main"):
        run = runs[name]
        points = run["points"]
        steps = [count(p["step"]) for p in points]
        require(steps == sorted(set(steps)) and steps[0] == 0, "Invalid development steps")
        for p in points:
            v = count(p["varied"], varied)
            a = count(count(p["correct"]) - v, plain)
            lang, summary = number(p["language_kl"]), number(p["summary_kl"])
            eligible = lang <= limits[0] and summary <= limits[1]
            require(p["eligible"] is eligible, "Eligibility disagrees with KL limits")
            rows.append((name, p["step"], a, plain, v, varied, a + v, plain + varied,
                         lang, summary, *limits, eligible, p["step"] == run["selected"]))
        best = max((p for p in points if p["eligible"]), key=lambda p: p["correct"])
        require(best["step"] == run["selected"], "Unexpected development selection")
        if name == "tight-kl":
            require(dict(best, step=0) == runs["main"]["points"][0], "Continuation mismatch")
    return rows


def blind_tables(blind, matching):
    plain, reworded = count(blind["plain_pairs"]), count(blind["reworded_pairs"])
    total, group = plain + reworded, count(blind["pairs_per_group"])
    require(total == 3 * group > 0, "Blind denominators disagree")
    released, grouped = blind["released"], blind["group_successes"]
    names = ("base", "plain-control", "tight-kl", "main", "unpinned-rep1")
    require(set(released) == set(names) and set(grouped) == set(names) | {"word_overlap"}, "Unexpected comparisons")
    cases, alternatives = count(matching["cases"]), count(matching["alternatives"])
    checkpoints, groups = [], []
    for name in (*names, "word_overlap"):
        if name in released:
            r = released[name]
            a, b = count(r["plain"], plain), count(r["reworded"], reworded)
            correct = count(r["both_correct"], total)
            require(a + b == correct, "Blind format counts disagree")
            checkpoints.append((name, a, plain, b, reworded, correct, total, count(r["identical"], total),
                                count(r["matches"], cases), cases, alternatives))
        else:
            correct = count(blind["control_correct_pairs"][name], total)
        scores = grouped[name]
        require(set(scores) == {"direct", "extra", "near"} and sum(scores.values()) == correct, "Group mismatch")
        for label in ("direct", "extra", "near"):
            groups.append((name, label, count(scores[label], group), group))
    return checkpoints, groups


def compute_rows(compute, runs):
    rows = []
    require([s["revision"] for s in compute["stages"]] == ["tight-kl", "main"], "Unexpected compute runs")
    for stage in compute["stages"]:
        name = stage["revision"]
        run = runs[name]
        steps, selected = count(stage["scheduled_steps"]), count(stage["selected_step"])
        require(steps == run["points"][-1]["step"] and selected == run["selected"], "Compute schedule mismatch")
        rows.append((name, steps, selected, number(stage["training_loop_seconds"]),
                     number(stage["reference_precompute_seconds"]), count(stage["peak_pytorch_allocation_mib"]),
                     count(stage["supervised_target_tokens"]), count(stage["kl_scored_target_tokens"])))
    for i, key in enumerate(("training_loop_seconds", "reference_precompute_seconds"), 3):
        require(math.isclose(sum(r[i] for r in rows), compute["combined"][key]), "Compute total mismatch")
    return rows


def build():
    training, corpus = read("training.json"), read("corpus.json")
    losses, compute = read("losses.json"), read("compute.json")
    require((training["schema_version"], losses["schema_version"], compute["schema_version"]) == (2, 1, 1), "Schema changed")
    require(corpus["foundation_005_language"]["next_token_targets"] == training["language"]["runs"]["005"]["targets"], "Corpus mismatch")
    require(corpus["release"]["languages"] == corpus["languages"]["distinct_codes"], "Language coverage mismatch")
    experiments, historical = history_tables(read("docs/history.json"), training["language"])
    checkpoints, groups = blind_tables(training["blind"], training["matching"])
    tables = {}

    def add(name, columns, rows, expected, keys=1):
        header = columns.split()
        require(len(rows) == expected == len({tuple(r[:keys]) for r in rows}), f"Missing or duplicate {name} rows")
        require(all(len(r) == len(header) for r in rows), f"Invalid {name} schema")
        tables[name] = header, rows

    add("experiments", "experiment title language_updates batch_windows targets_per_window training_targets "
        "shared_test_targets test_nats_per_target in_base_lineage", experiments, 5)
    add("historical_results", "experiment metric value unit denominator denominator_unit", historical, 14, 2)
    for field, size in (("languages", 11), ("countries", 12)):
        add(field, "bucket codes_in_bucket interviews release_interviews", coverage(corpus, field), size)
    add("validation", "stage update metric validation_loss selected test_loss full_stage_seconds",
        validation_rows(losses, training), 50, 2)
    trace = []
    for key, stage in read('stages.json')['series'].items():
        run, task = key.split('.')
        points = stage['validation']
        best = min(points, key=lambda p: p[1])[0]
        require(best == stage['best_step'] and points[-1][0] == stage['steps'], 'Invalid stage history')
        for step, value in points:
            trace.append(('foundation-' + run, task, count(step), stage['metric'], number(value), step == best,
                          number(stage['test']) if step == best else None, count(stage['batch']), number(stage['lr'])))
    add('stages', 'experiment stage update metric validation_value selected test_value batch learning_rate',
        trace, 238, 3)
    dev = training["development"]
    add("development", "run update plain_correct plain_pairs varied_correct varied_pairs both_correct total_pairs "
        "language_kl summary_kl max_language_kl max_summary_kl eligible selected", development_rows(dev), 37, 2)
    add("released_checkpoints", "checkpoint plain_correct plain_pairs reworded_correct reworded_pairs both_correct "
        "total_pairs identical_pairs matches matching_cases alternatives_per_case", checkpoints, 5)
    add("blind_groups", "system group_name both_correct group_pairs", groups, 18, 2)
    add("compute", "run scheduled_updates selected_update training_loop_seconds reference_precompute_seconds "
        "peak_pytorch_allocation_mib supervised_target_tokens kl_scored_target_tokens", compute_rows(compute, dev["runs"]), 2)
    return tables, corpus


def card(tables, corpus):
    configs = []
    for name in tables:
        default = "\n  default: true" if name == "experiments" else ""
        configs.append(f"- config_name: {name}{default}\n  data_files:\n  - split: train\n    path: {name}.csv")
    configs = "\n".join(configs)
    sizes = "\n".join(f"| `{name}` | {len(rows)} |" for name, (_, rows) in tables.items())
    return f"""---
pretty_name: Foundation measurements
license: cc-by-4.0
tags:
- evaluation
- tabular
configs:
{configs}
---

# Foundation measurements

I trained `reasoning_extraction` on interviews about AI, then asked it to pick the sentence
that answered a question. On 440 of 768 fictional test pairs, changing the question did
nothing to its answer. [Foundation](./foundation.md) is my account of how I got there.
The [system card](./system-card.md) compares 001–005 and documents what I released.

Foundation-001 through Foundation-005 are checkpoint names for `reasoning_extraction`.
The tables cover the five experiments and later synthetic training runs. Use them to
plot loss curves, audit checkpoint selection or compare paired scores. They contain no interview text, individual
observations or model weights. `train` is the Hub's table split, not a training set.

| Config (also the CSV stem) | Rows |
| --- | ---: |
{sizes}

```python
from datasets import load_dataset

repo = "MercuriusDream/foundation-measurements"
for row in load_dataset(repo, "released_checkpoints", split="train"):
    print(row["checkpoint"], row["both_correct"] / row["total_pairs"])

curve = load_dataset(repo, "validation", split="train")
print(curve.filter(lambda row: row["selected"])[:])
```

## Reading the tables

- Join `experiments` and `historical_results` on `experiment`. Language targets exclude
  replay. 001 was a separate pilot; 004 studied rules, so language fields are empty.
  Historical counts have explicit denominators. Percentages are already on a 0–100
  scale; 004 averages both proposals per card. The question-token count for 001 is
  unavailable. Its answer loss and 002's use the same 71,985 answer tokens, not the
  shared language test. The summary ratings are AI judgments, not human preferences.
- `languages` and `countries` count each of {corpus['release']['interviews']:,} public interviews once per field,
  not people or training examples. There are {corpus['languages']['distinct_codes']} language and {corpus['countries']['distinct_codes']} country codes.
  Each table lists the top ten codes, pools remaining codes in `other` and uses the
  full release as denominator. `missing` covers {corpus['countries']['missing']} blank countries. No locations
  were inferred. These are separate marginals, not a joint or representative sample.
- `stages` covers 21 stages in the five experiments. Each row is one validation measurement.
  The update is local to a stage and counts applied updates, not attempts. The selected
  row includes the corresponding test value. Expected failure includes exploration;
  greedy error does not. Batch units depend on the task. I report the configured learning
  rate, not a per-update schedule. The next table repeats the four stages leading to `base`.
- `validation` reports Foundation-005 loss by stage-local optimizer update. Only the
  first minimum carries the separate test loss and full stage wall time, including
  updates after selection. Cross-entropy and DPO logistic loss are different objectives;
  do not pool them. Validation sample counts are not in these aggregates.
- `development` counts pairs with both answers correct; plain is total correct minus
  varied. KL is relative to base. Selection maximizes correct pairs within both KL
  limits. `main` starts at the selected `tight-kl` update. Development is not blind.
- `released_checkpoints` compares the five released branches of Foundation-005.
  `both_correct` requires two exact answers per pair. `identical_pairs` counts identical responses within a
  pair. `matches` uses a separate supplied-summary answer-matching task. `blind_groups`
  partitions the same pairs another way and adds the `word_overlap` rule baseline.
  Do not add format and group totals or treat repeated scenarios as independent.
- `compute` covers only two synthetic runs on one NVIDIA H200 each. Loop seconds include
  evaluation and all scheduled updates. Reference precomputation is separate. Peak
  allocation is rounded down in MiB, not total device memory. Token counts measure
  supervised or KL-scored positions, not corpus size or total project compute.

## Sources, changes and attribution

Anthropic, [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), is the source of the public
interview counts. MercuriusDream counted language and country fields, grouped codes,
separated missing countries and added release denominators. No interviews are redistributed.
The experiment, evaluation and compute measurements are MercuriusDream's own work,
not Anthropic results. The card license covers these aggregate tables, not linked
models, software or other third-party material. Retain attribution and note changes.

MercuriusDream flattened the public website aggregates, normalized names and units,
separated paired metrics and added selection flags. See the
[Foundation deep dive](https://extraction.mercuriusdream.com/deep-dive/#foundation) and
[Foundation report](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/foundation.md).
Website inputs: [history](https://github.com/MercuriusDream/reasoning_extraction/blob/main/docs/history.json),
[stages](https://extraction.mercuriusdream.com/stages.json),
[corpus](https://extraction.mercuriusdream.com/corpus.json),
[losses](https://extraction.mercuriusdream.com/losses.json),
[training](https://extraction.mercuriusdream.com/training.json) and
[compute](https://extraction.mercuriusdream.com/compute.json).
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new output directory (must not exist)")
    output = parser.parse_args().output
    tables, corpus = build()
    text = card(tables, corpus)
    articles = {name: (ROOT / name).read_bytes() for name in ('foundation.md', 'system-card.md')}
    try:
        output.mkdir(parents=True, exist_ok=False)
    except FileExistsError:
        parser.error("output directory must not exist")
    for name, (header, rows) in tables.items():
        with (output / f"{name}.csv").open("x", encoding="utf-8", newline="") as handle:
            writer = csv.writer(handle, lineterminator="\n")
            writer.writerow(header)
            writer.writerows(rows)
        print(f"{name}.csv: {len(rows)}")
    for name, data in articles.items():
        (output / name).write_bytes(data)
    with (output / "README.md").open("x", encoding="utf-8", newline="") as handle:
        handle.write(text)


if __name__ == "__main__":
    main()
