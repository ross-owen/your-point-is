const VotesList = require('../models/VotesList');

// Numeric value of a card, or null if the card doesn't count toward the average.
// Matches the pie chart in views/partials/voted.ejs: "½" is 0.5, while "?" and
// the T-shirt sizes have no value.
function cardValue(card) {
    if (card === '½') {
        return 0.5;
    }
    if (typeof card !== 'string' && typeof card !== 'number') {
        return null;
    }
    if (String(card).trim() === '') {
        return null;
    }
    const value = Number(card);
    return Number.isFinite(value) ? value : null;
}

// Average of the cards that have a numeric value, rounded to 2 decimal places,
// or null if none of them do.
function averageVote(votes) {
    let sum = 0;
    let count = 0;
    for (const vote of votes) {
        const value = cardValue(vote.card);
        if (value !== null) {
            sum += value;
            count++;
        }
    }
    if (count === 0) {
        return null;
    }
    return Math.round((sum / count) * 100) / 100;
}

// Save a revealed round. `votes` is the [{name, card}] list sent to the room.
// Rounds nobody voted in aren't saved. Returns the saved document, or null.
async function recordVotes(roomCode, votes) {
    if (!Array.isArray(votes) || votes.length === 0) {
        return null;
    }
    return VotesList.create({
        roomCode: roomCode,
        voteAverage: averageVote(votes),
        votes: votes.map((v) => ({name: v.name, card: String(v.card)})),
        date: new Date(),
    });
}

module.exports = {
    cardValue,
    averageVote,
    recordVotes,
};
