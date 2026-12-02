const mongoose = require('mongoose');

// one document per revealed round, saved when the host clicks "Your Point Is?"
const votesListSchema = new mongoose.Schema({
    id: mongoose.Types.ObjectId,
    roomCode: {
        type: String,
        required: true,
        index: true,
    },
    storyId: String,
    // null when no card in the round has a numeric value (e.g. T-shirt sizes or only "?")
    voteAverage: {
        type: Number,
        default: null,
    },
    votes: [
        {
            _id: false,
            name: String,
            card: String,
        },
    ],
    date: {
        type: Date,
        default: Date.now,
    },
})

module.exports = mongoose.model('Votes List', votesListSchema);
