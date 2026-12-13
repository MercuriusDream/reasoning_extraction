"""Generate comparisons.json from the pinned evaluation and protocol aggregates."""

import argparse
import hashlib
import json
from pathlib import Path


OUTPUT = Path(__file__).resolve().parents[1] / 'comparisons.json'
EVALUATION_SHA256 = '0c0d8c65030a24df427dee7009a0cec168b9a57c95edc7bf56fd7f9731b939d7'
PROTOCOL_SHA256 = 'cb3d0f2e9738afd5bbff79ccc976b980048c6aca7e0de367a9a4f9db5fc19251'
PUBLIC_SUMMARY_SHA256 = '9c2f56fb73f0145d1291f6729593851a35629bc95b03fa2bbd81b955afd3b882'
MODELS = (
    ('base', None),
    ('plain-control', 'v6-plain-rep1-pin-ad2'),
    ('tight-kl', 'v6-varied-rep1-pin-ad2'),
    ('main', 'v7-varied-rep1-cool-tight'),
    ('unpinned-rep1', 'v5-varied-rep1-kl65'),
)
GROUPS = ('direct', 'near', 'extra')
FORMATS = ('plain', 'before', 'after', 'record')
POSITIONS = ('1_of_2', '2_of_2', '1_of_3', '2_of_3', '3_of_3')
OUTCOMES = ('exact_sentence', 'partial_fact', 'opposite_sentence', 'extra_sentence',
            'other_literal', 'wrong_length', 'nonspan', 'empty', 'unfinished')
PAIR_COUNTS = ('pairs', 'paired', 'paired_fact', 'paired_literal', 'identical',
               'both_orders', 'order_tests', 'both_assignments', 'assignment_tests',
               'all_eight', 'scenario_formats')


def load(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f'{path.name}: SHA256 mismatch')
    return json.loads(data)


def prompt_counts(row):
    result = {key: row[key] for key in ('prompts', 'exact', 'strict', 'fact')}
    result['outcomes'] = {key: row['outcomes'][key] for key in OUTCOMES}
    if sum(result['outcomes'].values()) != row['prompts']:
        raise ValueError('Incomplete outcome counts')
    return result


def vs_base(change):
    # The intervals are differences in rates, not absolute rates or percentages.
    result = {'scenarios': change['scenarios']}
    for metric in ('paired', 'exact', 'strict', 'fact'):
        rate = change[metric + '_rate']
        result[metric] = {'delta': rate['delta'], 'ci95': rate['ci95']}
    if 'scenario_sign' in change:
        result['scenario_sign'] = {key: change['scenario_sign'][key] for key in
                                   ('improved', 'declined', 'tied', 'p_two_sided')}
    return result


def model(branch, checkpoint):
    grounding = checkpoint['retention']['comparison']['grounding']
    correct = grounding['top1'] * 128
    if grounding['top1_examples'] != 128 or correct != round(correct):
        raise ValueError('Unexpected matching panel')
    blind = checkpoint['blind']
    changes = checkpoint.get('blind_vs_dpo')

    def segment(key, label=None):
        row = blind[key] if label is None else blind[key][label]
        result = prompt_counts(row)
        result.update({name: row[name] for name in PAIR_COUNTS})
        if changes is not None:
            result['vs_base'] = vs_base(changes[key] if label is None else changes[key][label])
        return result

    overall = segment('overall')
    for key in ('unique_displays', 'paired_in_all_formats'):
        overall[key] = blind[key]
    return {
        'id': branch,
        'matching': int(correct),
        'overall': overall,
        'groups': {key: segment('by_group', key) for key in GROUPS},
        'formats': {key: segment('by_format', key) for key in FORMATS},
        'reworded': segment('reworded'),
        'positions': {key: prompt_counts(blind['by_position'][key]) for key in POSITIONS},
    }


def control(row, protocol):
    def pairs(count, denominator):
        return {'paired': count, 'pairs': protocol[denominator]}

    return {
        'overall': dict(pairs(row['overall'], 'pairs'), prompts=protocol['prompts'],
                        exact=row['exact'], strict=row['strict']),
        'groups': {key: pairs(row['by_group'][key], 'pairs_per_group') for key in GROUPS},
        'formats': {key: pairs(row['by_format'][key], 'pairs_per_format') for key in FORMATS},
        'reworded': pairs(row['reworded'], 'reworded_pairs'),
    }


def snapshot(evaluation, protocol):
    if evaluation['blind_protocol_sha256'] != PROTOCOL_SHA256:
        raise ValueError('Evaluation refers to a different protocol')
    models = []
    for branch, name in MODELS:
        checkpoint = evaluation['reference'] if name is None else evaluation['candidates'][name]
        models.append(model(branch, checkpoint))
    return {
        'schema_version': 1,
        'matching_cases': 128,
        'scenario_bootstrap_draws': protocol['draws'],
        'models': models,
        'controls': {key: control(protocol['controls'][key], protocol)
                     for key in ('first', 'last', 'word_overlap')},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('evaluation', type=Path)
    parser.add_argument('protocol', type=Path)
    parser.add_argument('--check', action='store_true', help='verify output without writing')
    args = parser.parse_args()
    evaluation = load(args.evaluation, EVALUATION_SHA256)
    # The public summary deliberately omits any private evaluation material.
    if hashlib.sha256(args.protocol.read_bytes()).hexdigest() == PROTOCOL_SHA256:
        protocol = load(args.protocol, PROTOCOL_SHA256)
    else:
        protocol = load(args.protocol, PUBLIC_SUMMARY_SHA256)
        if protocol['blind_protocol_sha256'] != PROTOCOL_SHA256:
            raise ValueError('Public summary refers to a different evaluation')
    data = (json.dumps(snapshot(evaluation, protocol), indent=2, allow_nan=False) + '\n').encode()
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != data:
            raise SystemExit('comparisons.json is missing or stale')
    else:
        OUTPUT.write_bytes(data)


if __name__ == '__main__':
    main()
