# Calendar source

Used for one ask only: "prep me for my next meeting." It is optional.

## Is one connected?

A calendar is connected when the session has a tool whose name ends in
`list_events`. Match on the end of the name only; the prefix varies.

## Finding the next meeting

1. Call `list_events` for today and tomorrow (pass a time range when the tool
   accepts one).
2. Work out the owner's own email domain from the attendee marked `self: true`
   (or the organizer, when no attendee is marked).
3. The next meeting is the earliest event that has not ended yet and has at
   least one attendee whose email domain differs from the owner's.
4. Its outside attendees become the subject. If they share one company (one
   email domain, or person notes that name the same company), that company is
   the subject and the attendees are the people in the room. Otherwise the
   first outside attendee is the subject.
5. Resolve each outside attendee to a person note by name or email when one
   exists, so titles come from the owner's notes.

## When there is no answer

- No calendar tool: use the fixed "calendar isn't connected" line from
  `SKILL.md` and wait for the owner to name the person.
- No qualifying meeting today or tomorrow: use the fixed "no meeting" line.
