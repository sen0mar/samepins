import { describe, expect, it } from 'vitest';
import { readPlan } from './plan-result.mjs';

const change = (address, actions, more = {}) => ({
  address,
  change: { actions, before: null, after: null, ...more },
});

const plan = (resources, more = {}) => ({
  applyable: resources.length > 0,
  resource_changes: resources,
  ...more,
});

describe('readPlan', () => {
  it('finds nothing to do in an empty plan', () => {
    const result = readPlan(plan([change('aws_eip.server', ['no-op'])], { applyable: false }));

    expect(result).toMatchObject({ hasChanges: false, changed: [], removed: [] });
  });

  it('lists what changes, without what is only read', () => {
    const result = readPlan(
      plan([
        change('data.aws_route53_zone.main', ['read']),
        change('aws_sns_topic.alerts', ['create']),
        change('aws_eip.server', ['update']),
      ]),
    );

    expect(result).toMatchObject({
      hasChanges: true,
      changed: ['aws_sns_topic.alerts', 'aws_eip.server'],
      removed: [],
    });
  });

  it('counts deleted, replaced and forgotten things as removed', () => {
    const result = readPlan(
      plan([
        change('deleted', ['delete']),
        change('replaced', ['delete', 'create']),
        change('replaced_the_other_way', ['create', 'delete']),
        change('forgotten', ['forget']),
        change('updated', ['update']),
      ]),
    );

    expect(result.removed).toEqual(['deleted', 'replaced', 'replaced_the_other_way', 'forgotten']);
  });

  it('sees a change of an output or of the state only', () => {
    expect(readPlan(plan([], { applyable: true })).hasChanges).toBe(true);
  });

  it('refuses a plan it does not understand', () => {
    expect(() => readPlan({ resource_changes: [] })).toThrow('applyable');
  });
});

describe('the fingerprint of a plan', () => {
  const fingerprint = (...input) => readPlan(plan(...input)).fingerprint;
  const update = (more) => [change('aws_eip.server', ['update'], more)];

  it('is the same for the same changes', () => {
    expect(fingerprint(update({ after: { a: 1 } }))).toBe(fingerprint(update({ after: { a: 1 } })));
  });

  it('changes with the values, the action, the thing or an output', () => {
    const first = fingerprint(update({ after: { a: 1 } }));

    expect(fingerprint(update({ after: { a: 2 } }))).not.toBe(first);
    expect(fingerprint([change('aws_eip.server', ['create'], { after: { a: 1 } })])).not.toBe(
      first,
    );
    expect(fingerprint([change('aws_eip.other', ['update'], { after: { a: 1 } })])).not.toBe(first);
    expect(fingerprint(update({ after: { a: 1 } }), { output_changes: { x: 1 } })).not.toBe(first);
  });

  it('changes with what is moved or imported, though neither changes the thing itself', () => {
    const moved = (from) => fingerprint([{ ...change('b', ['no-op']), previous_address: from }]);
    const imported = (id) => fingerprint([change('b', ['no-op'], { importing: { id } })]);

    expect(moved('a')).not.toBe(moved('c'));
    expect(imported('1')).not.toBe(imported('2'));
  });

  // It is public, and an address could be guessed from it.
  it('does not depend on a sensitive value', () => {
    const to = (email) =>
      update({
        after: { protocol: 'email', to: [email] },
        after_sensitive: { to: [true] },
        before: { to: [`old ${email}`] },
        before_sensitive: { to: [true] },
      });

    expect(fingerprint(to('a@example.com'))).toBe(fingerprint(to('b@example.com')));
  });

  it('does not depend on a sensitive output', () => {
    const output = (after) => ({ output_changes: { email: { after, after_sensitive: true } } });

    expect(fingerprint([], output('a'))).toBe(fingerprint([], output('b')));
  });
});
