require('dotenv').config();
const Room = require('../models/Room');
const VotesList = require('../models/VotesList');

async function getUserRooms(req, res) {
  const userId = req.user.id;
  const rooms = await Room.find({ ownerId: userId }).sort({ _id: -1 });
  res.status(200).json(rooms);
}

// revealed rounds for a room, newest first
async function getRoomVotes(req, res) {
  const rounds = await VotesList.find({ roomCode: req.params.code })
    .sort({ date: -1 })
    .lean();
  res.status(200).json(
    rounds.map((round) => ({
      date: round.date,
      voteAverage: round.voteAverage,
      votes: round.votes,
    }))
  );
}

async function deleteRoom(req, res) {
  try {
    await Room.deleteOne({roomCode: req.params.code});
    // the room's vote history goes with it, so a new room that later gets
    // the same code doesn't inherit it
    await VotesList.deleteMany({roomCode: req.params.code});
    res.status(200).json({ message: 'Room deleted successfully' });
  } catch (e) {
    console.error('Error deleting room:', e);
    res.status(e.status ? 400 : 500).json({ message: 'Failed to delete room' });
  }
}

module.exports = {
  getUserRooms,
  getRoomVotes,
  deleteRoom,
};
