const {test, mock, afterEach} = require('node:test');
const assert = require('node:assert/strict');

const Room = require('../models/Room');
const VotesList = require('../models/VotesList');
const controller = require('../controllers/apiController');

afterEach(() => mock.restoreAll());

function fakeRes() {
    return {
        statusCode: null,
        body: undefined,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

test('getRoomVotes returns the room history newest first', async () => {
    const rounds = [
        {_id: '2', roomCode: 'abc12', date: new Date('2025-08-02'), voteAverage: 5, votes: [{name: 'Ann', card: '5'}]},
        {_id: '1', roomCode: 'abc12', date: new Date('2025-08-01'), voteAverage: null, votes: [{name: 'Ann', card: '?'}]},
    ];
    let sortedBy;
    const find = mock.method(VotesList, 'find', () => ({
        sort(order) {
            sortedBy = order;
            return {lean: async () => rounds};
        },
    }));

    const res = fakeRes();
    await controller.getRoomVotes({params: {code: 'abc12'}}, res);

    assert.deepEqual(find.mock.calls[0].arguments[0], {roomCode: 'abc12'});
    assert.deepEqual(sortedBy, {date: -1});
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, [
        {date: new Date('2025-08-02'), voteAverage: 5, votes: [{name: 'Ann', card: '5'}]},
        {date: new Date('2025-08-01'), voteAverage: null, votes: [{name: 'Ann', card: '?'}]},
    ]);
});

test('deleteRoom also deletes the room vote history', async () => {
    const deleteRoom = mock.method(Room, 'deleteOne', async () => ({}));
    const deleteHistory = mock.method(VotesList, 'deleteMany', async () => ({}));

    const res = fakeRes();
    await controller.deleteRoom({params: {code: 'abc12'}}, res);

    assert.deepEqual(deleteRoom.mock.calls[0].arguments[0], {roomCode: 'abc12'});
    assert.deepEqual(deleteHistory.mock.calls[0].arguments[0], {roomCode: 'abc12'});
    assert.equal(res.statusCode, 200);
});

test('deleteRoom answers with an error instead of hanging when the delete fails', async () => {
    mock.method(Room, 'deleteOne', async () => {
        throw new Error('db down');
    });
    mock.method(console, 'error', () => {});

    const res = fakeRes();
    await controller.deleteRoom({params: {code: 'abc12'}}, res);

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, {message: 'Failed to delete room'});
});
