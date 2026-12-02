# your-point-is

Your Point Is? An agile story point estimator for refinements and iteration planning

# team members

- Ross L. Owen

  - D&C 9:8-9
    - 8 But, behold, I say unto you, that you must study it out in your mind; then you must ask me if it be right, and if it is right I will cause that your bosom shall burn within you; therefore, you shall feel that it is right.
    - 9 But if it be not right you shall have no such feelings, but you shall have a stupor of thought that shall cause you to forget the thing which is wrong; therefore, you cannot write that which is sacred save it be given you from me.

- Agustín Pariente

  - "You can easily judge the character of a man by how he treats those who can do nothing for him."

- Hugo Pariente
  - "Never let a problem to be solved become more important than a person to be loved" (Monson, 2013)

- Jace Bright
  - "When it comes to hating, gossiping, ignoring, ridiculing, holding grudges, or wanting to cause harm - stop it!" (Uchtdorf, 2012)

# production url
- https://your-point-is.onrender.com/

# vote history
- each revealed round is saved with the `VotesList` model (room code, votes, average, date)
- room owners can read a room's history, newest first, at `GET /api/room/{code}/votes`
- deleting a room also deletes its history

# tests
- `npm test` (uses the built-in `node:test` runner, no database needed)
