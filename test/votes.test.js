const {test, mock, afterEach} = require('node:test');
const assert = require('node:assert/strict');

const VotesList = require('../models/VotesList');
const {cardValue, averageVote, recordVotes} = require('../utilities/votes');

afterEach(() => mock.restoreAll());

test('cardValue handles every deck', () => {
    assert.equal(cardValue('0'), 0);
    assert.equal(cardValue('13'), 13);
    assert.equal(cardValue('½'), 0.5);
    assert.equal(cardValue(8), 8);
    assert.equal(cardValue('?'), null);
    assert.equal(cardValue('XL'), null);
    assert.equal(cardValue(''), null);
    assert.equal(cardValue(null), null);
    assert.equal(cardValue(undefined), null);
});

test('averageVote matches the pie chart average', () => {
    // the example from issue #22: 3 + 3 + 2 => 2.67
    assert.equal(
        averageVote([{card: '3'}, {card: '3'}, {card: '2'}]),
        2.67
    );
    // "?" doesn't count, "½" counts as 0.5
    assert.equal(
        averageVote([{card: '½'}, {card: '1'}, {card: '?'}]),
        0.75
    );
    // a 0 vote still counts
    assert.equal(averageVote([{card: '0'}, {card: '1'}]), 0.5);
});

test('averageVote is null when nothing has a numeric value', () => {
    assert.equal(averageVote([]), null);
    assert.equal(averageVote([{card: '?'}]), null);
    assert.equal(averageVote([{card: 'S'}, {card: 'XL'}]), null);
});

test('recordVotes saves the round with its average', async () => {
    const create = mock.method(VotesList, 'create', async (doc) => doc);

    const saved = await recordVotes('abc12', [
        {name: 'Ann', card: '5'},
        {name: 'Bob', card: '8'},
        {name: 'Cy', card: '?'},
    ]);

    assert.equal(create.mock.callCount(), 1);
    const doc = create.mock.calls[0].arguments[0];
    assert.equal(doc.roomCode, 'abc12');
    assert.equal(doc.voteAverage, 6.5);
    assert.deepEqual(doc.votes, [
        {name: 'Ann', card: '5'},
        {name: 'Bob', card: '8'},
        {name: 'Cy', card: '?'},
    ]);
    assert.ok(doc.date instanceof Date);
    assert.equal(saved, doc);
});

test('recordVotes stores a null average for T-shirt sizes', async () => {
    const create = mock.method(VotesList, 'create', async (doc) => doc);

    await recordVotes('abc12', [{name: 'Ann', card: 'M'}]);

    assert.equal(create.mock.calls[0].arguments[0].voteAverage, null);
});

test('recordVotes skips rounds with no votes', async () => {
    const create = mock.method(VotesList, 'create', async (doc) => doc);

    assert.equal(await recordVotes('abc12', []), null);
    assert.equal(await recordVotes('abc12', undefined), null);
    assert.equal(create.mock.callCount(), 0);
});

test('the schema accepts what recordVotes builds', async () => {
    const doc = new VotesList({
        roomCode: 'abc12',
        voteAverage: null,
        votes: [{name: 'Ann', card: '5'}],
    });
    await doc.validate();
    assert.ok(doc.date instanceof Date);
    assert.deepEqual(doc.toObject().votes, [{name: 'Ann', card: '5'}]);

    await assert.rejects(new VotesList({votes: []}).validate(), /roomCode/);
});
