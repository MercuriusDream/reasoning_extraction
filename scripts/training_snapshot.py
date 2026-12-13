"""Select public aggregate counts from the archived measurements and the published model evaluation."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EVALUATION = 'https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/a779fd254c76885e374852915760b19157df1f23/evaluation.json'
BRANCHES = {
    'base': None,
    'plain-control': 'v6-plain-rep1-pin-ad2',
    'tight-kl': 'v6-varied-rep1-pin-ad2',
    'main': 'v7-varied-rep1-cool-tight',
    'unpinned-rep1': 'v5-varied-rep1-kl65',
}


def snapshot(archive, evaluation, protocol):
    sources = {}

    def load(name):
        raw = (evaluation if name == EVALUATION else archive / name).read_bytes()
        sources[name] = sha256(raw).hexdigest()
        return json.loads(raw)

    earlier = load('docs/model/measurements.json')['series']
    run = load('docs/model/measurements005.json')
    audit = load('docs/huggingface/replication.json')['continuations']
    release = load(EVALUATION)
    if sources[EVALUATION] != '0c0d8c65030a24df427dee7009a0cec168b9a57c95edc7bf56fd7f9731b939d7':
        raise ValueError('Expected the pinned release evaluation')
    raw_protocol = protocol.read_bytes()
    if sha256(raw_protocol).hexdigest() != release['blind_protocol_sha256']:
        raise ValueError('Evaluation protocol differs from the published hash')
    sources['blind_protocol.json'] = release['blind_protocol_sha256']
    controls = json.loads(raw_protocol)['controls']
    main = release['candidates'][BRANCHES['main']]
    stages = run['stages']
    language = {}
    for name in ('001', '002', '003', '005'):
        data = stages['pretrain'] if name == '005' else earlier[name + '.pretrain']
        if data['steps'] != data['best_step']:
            raise ValueError('Expected language selection at the last step')
        language[name] = dict(updates=data['steps'], batch=data['batch'], targets=data['steps'] * data['batch'] * 256,
                              inherited=name != '001', test_nats_per_target=data['test'])
    timing = {key: {field: stages[key][field] for field in ('steps', 'best_step', 'seconds')}
              for key in ('pretrain', 'mid', 'sft', 'dpo')}
    matches = {}
    excerpts = {}
    for key in ('init', 'pretrain', 'mid', 'sft', 'dpo'):
        comparison = run['comparisons'][key]
        score = comparison['grounding']
        if score['top1_examples'] != 128:
            raise ValueError('Unexpected matching denominator')
        matches[key] = round(score['top1'] * 128)
        if key in ('mid', 'sft', 'dpo'):
            excerpts[key] = literal(comparison)
    excerpts['main'] = literal(release['candidates'][BRANCHES['main']]['retention']['comparison'])
    if excerpts['dpo'] != literal(release['reference']['retention']['comparison']):
        raise ValueError('DPO and base scores disagree')
    panels = {}
    groups = {}
    for branch, name in BRANCHES.items():
        checkpoint = release['candidates'][name] if name else release['reference']
        blind = checkpoint['blind']
        recognition = checkpoint['retention']['comparison']['grounding']
        if recognition['top1_examples'] != 128:
            raise ValueError('Unexpected retention panel')
        plain, varied = blind['by_format']['plain'], blind['reworded']
        if (plain['pairs'], varied['pairs'], blind['overall']['pairs']) != (192, 576, 768):
            raise ValueError('Unexpected quotation panel')
        panels[branch] = dict(plain=plain['paired'], reworded=varied['paired'], both_correct=blind['overall']['paired'],
                              identical=blind['overall']['identical'], matches=round(128 * recognition['top1']))
        groups[branch] = {key: row['paired'] for key, row in blind['by_group'].items()}
        assert all(row['pairs'] == 256 for row in blind['by_group'].values())
        assert sum(groups[branch].values()) == panels[branch]['both_correct']
    groups['word_overlap'] = controls['word_overlap']['by_group']
    assert sum(groups['word_overlap'].values()) == controls['word_overlap']['overall']
    development = {}
    for branch in ('plain-control', 'tight-kl', 'main'):
        name = BRANCHES[branch]
        raw = (archive / '.runtime/005-robust-jobs/selected' / name / 'summary.json').read_bytes()
        sources[f'{name}/summary.json'] = sha256(raw).hexdigest()
        summary = json.loads(raw)
        points = []
        for row in summary['eval_history']:
            plain = round(1024 * row['plain_paired'])
            varied = round(1024 * row['varied_paired'])
            if plain + varied != row['dev_score'] * 2048:
                raise ValueError('Development totals changed')
            points.append(dict(step=row['step'], correct=plain + varied, varied=varied,
                               language_kl=row['anchor_lang_kl'], summary_kl=row['anchor_sum_plain_kl'],
                               eligible=row['eligible']))
        development[branch] = dict(selected=summary['best_step'], points=points)
    return {
        'schema_version': 2, 'source_sha256': sources,
        'language': {'targets_per_window': 256, 'shared_test_targets': 4096, 'runs': language,
                     'note': '001 was a separate pilot. The path to base includes 002 language and SFT, 003 language and the first four 005 stages. Counts exclude replay.'},
        'foundation_005': {'stages': timing, 'note': 'Full local stage seconds, including evaluation and updates after selection. Not total project compute.'},
        'matching': {'cases': 128, 'alternatives': 4, 'correct': matches, 'note': 'init is 003 language. A supplied summary was scored against each answer.'},
        'literal': {'cases': 128, 'successes': excerpts, 'note': 'A stopped, exact 6–18 word excerpt, not necessarily relevant. dpo is base.'},
        'development': {'plain_pairs': 1024, 'varied_pairs': 1024, 'max_language_kl': .15, 'max_summary_kl': .30,
                        'runs': development, 'note': 'main starts at the selected tight-kl checkpoint, not its last update. KL is relative to base.'},
        'blind': {'plain_pairs': 192, 'reworded_pairs': 576, 'released': panels,
                  'pairs_per_group': 256, 'group_successes': groups,
                  'main_correct_answers': main['blind']['overall']['exact'],
                  'main_vs_base_paired_rate': main['blind_vs_dpo']['overall']['paired_rate'],
                  'control_correct_pairs': {label: row['overall'] for label, row in controls.items()},
                  'control_method': 'Recomputed deterministic rules from the hash-matched protocol. Word overlap counts distinct lowercase ASCII words shared with the full request; ties select the first sentence.',
                  'note': 'Both questions must receive their exact target sentence. Same fictional scenarios in different formats. Five released checkpoints of seven evaluated.'},
        'prefix_check': {'checkpoint': 'base', 'given_reply_tokens': audit['prefix'],
                         'note': 'Consecutive greedy matches starting at the first withheld answer token. Not a privacy guarantee.',
                         'samples': {key: {'pairs': sample['pairs'], 'at_least': sample['matches']} for key, sample in audit['results'].items()}},
    }


def literal(comparison):
    tasks = comparison['free']
    if any(tasks[key]['count'] != 128 for key in ('evidence', 'evidence_transfer')):
        raise ValueError('Unexpected excerpt denominator')
    return dict(ordinary=tasks['evidence']['strict_successes'], reworded=tasks['evidence_transfer']['strict_successes'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='research root with aggregate measurements, replication record and selected job summaries')
    parser.add_argument('evaluation', type=Path, help=f'local copy of {EVALUATION}')
    parser.add_argument('protocol', type=Path, help='canonical blind protocol with aggregate deterministic controls')
    options = parser.parse_args()
    (ROOT / 'training.json').write_text(json.dumps(snapshot(options.archive, options.evaluation, options.protocol), indent=2, ensure_ascii=False) + '\n')
