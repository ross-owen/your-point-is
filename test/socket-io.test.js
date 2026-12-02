const {test, mock, beforeEach, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const Vote = require('../models/Vote');
const VotesList = require('../models/VotesList');
const configureSocketIO = require('../config/socket-io');

let io;
let broadcasts;

beforeEach(() => {
    mock.method(console, 'log', () => {});
    mock.method(console, 'warn', () => {});
    mock.method(console, 'error', () => {});

    io = configureSocketIO(http.createServer(), (req, res, next) => next());
    broadcasts = [];
    mock.method(io, 'to', (room) => ({
        emit: (event, payload) => broadcasts.push({room, event, payload}),
    }));
});

afterEach(() => mock.restoreAll());

// Runs the real 'connection' handler against a minimal stand-in for a socket.io
// socket, so the event handlers can be called directly without a network client.
function connect(id) {
    const handlers = {};
    const sent = [];
    const socket = {
        id,
        handshake: {sessionID: `session-${id}`, session: {}},
        data: {},
        rooms: new Set([id]),
        on: (event, fn) => {
            handlers[event] = fn;
        },
        emit: (event, ...args) => sent.push([event, ...args]),
        join(room) {
            this.rooms.add(room);
        },
        leave(room) {
            this.rooms.delete(room);
        },
        disconnect() {},
    };
    io.sockets.sockets.set(id, socket);
    for (const listener of io.sockets.listeners('connection')) {
        listener(socket);
    }
    return {socket, handlers, sent};
}

function joined(id, room, name) {
    const client = connect(id);
    client.handlers.join_room(room, name);
    return client;
}

for (const [event, payload] of [
    ['new_round', 'nope1'],
    ['collect_votes', 'nope1'],
    ['pass_vote', {room: 'nope1', vote: null}],
]) {
    test(`${event} for a room the socket hasn't joined is rejected, not a crash`, async () => {
        const getVotes = mock.method(Vote, 'find', async () => []);
        const save = mock.method(Vote, 'deleteOne', async () => ({}));
        const {handlers, sent} = connect('s1');

        await handlers[event](payload);

        assert.deepEqual(sent, [['error', 'Invalid room.']]);
        assert.equal(io.roomState.has('nope1'), false);
        assert.equal(getVotes.mock.callCount(), 0);
        assert.equal(save.mock.callCount(), 0);
        assert.equal(broadcasts.length, 0);
    });
}

test('an event for a room the server forgot (e.g. after a restart) is rejected', async () => {
    const {handlers, sent} = joined('s1', 'abc12', 'Host');
    io.roomParticipants.delete('abc12');

    handlers.new_round('abc12');

    assert.deepEqual(sent.at(-1), ['error', 'Invalid room.']);
});

test('pass_vote without a payload is rejected, not a crash', async () => {
    const {handlers, sent} = joined('s1', 'abc12', 'Host');

    await handlers.pass_vote(undefined);

    assert.deepEqual(sent.at(-1), ['error', 'Invalid room.']);
});

test('new_round still starts the round for a joined socket', () => {
    const host = joined('s1', 'abc12', 'Host');
    joined('s2', 'abc12', 'Ann');
    broadcasts = [];

    host.handlers.new_round('abc12');

    assert.equal(io.roomState.get('abc12'), 'voting');
    assert.equal(broadcasts.length, 1);
    assert.equal(broadcasts[0].event, 'started_new_round');
    assert.deepEqual(broadcasts[0].payload.participants, [
        ['Host', 'voting'],
        ['Ann', 'voting'],
    ]);
});

test('collect_votes reveals the votes and records the round', async () => {
    mock.method(Vote, 'find', async () => [
        {displayName: 'Host', vote: '3'},
        {displayName: 'Ann', vote: '5'},
        {displayName: 'Bob', vote: '?'},
    ]);
    mock.method(Vote, 'deleteMany', async () => ({}));
    const order = [];
    const create = mock.method(VotesList, 'create', async (doc) => {
        order.push('recorded');
        return doc;
    });
    const host = joined('s1', 'abc12', 'Host');
    broadcasts = [];
    io.to = (room) => ({
        emit: (event, payload) => {
            order.push(event);
            broadcasts.push({room, event, payload});
        },
    });

    await host.handlers.collect_votes('abc12');

    const votes = [
        {name: 'Host', card: '3'},
        {name: 'Ann', card: '5'},
        {name: 'Bob', card: '?'},
    ];
    assert.deepEqual(broadcasts, [{room: 'abc12', event: 'voted', payload: votes}]);
    // the room sees the result before we wait on the database
    assert.deepEqual(order, ['voted', 'recorded']);
    assert.equal(create.mock.callCount(), 1);
    const doc = create.mock.calls[0].arguments[0];
    assert.equal(doc.roomCode, 'abc12');
    assert.equal(doc.voteAverage, 4);
    assert.deepEqual(doc.votes, votes);
});

test('collect_votes with no votes cast records nothing', async () => {
    mock.method(Vote, 'find', async () => []);
    mock.method(Vote, 'deleteMany', async () => ({}));
    const create = mock.method(VotesList, 'create', async (doc) => doc);
    const host = joined('s1', 'abc12', 'Host');
    broadcasts = [];

    await host.handlers.collect_votes('abc12');

    assert.deepEqual(broadcasts, [{room: 'abc12', event: 'voted', payload: []}]);
    assert.equal(create.mock.callCount(), 0);
});

test('a failure to record the round does not affect the reveal', async () => {
    mock.method(Vote, 'find', async () => [{displayName: 'Ann', vote: '5'}]);
    mock.method(Vote, 'deleteMany', async () => ({}));
    mock.method(VotesList, 'create', async () => {
        throw new Error('db down');
    });
    const host = joined('s1', 'abc12', 'Host');
    broadcasts = [];

    await host.handlers.collect_votes('abc12');

    assert.equal(broadcasts.length, 1);
    assert.equal(broadcasts[0].event, 'voted');
    assert.equal(host.sent.some(([event]) => event === 'error'), false);
});

test('a database error while collecting votes is reported, not thrown', async () => {
    mock.method(Vote, 'find', async () => {
        throw new Error('db down');
    });
    const host = joined('s1', 'abc12', 'Host');
    broadcasts = [];

    await host.handlers.collect_votes('abc12');

    assert.deepEqual(host.sent.at(-1), ['error', 'Server error.']);
    assert.equal(broadcasts.length, 0);
});
