using System;

// How much a walk message matters. Only an Error interrupts a message that is still being read. Of
// the messages that wait, the higher level is kept.
//   Hint   why the last click or key did nothing
//   Note   a mark was confirmed
//   Error  the Woodland Map declined a mark
internal enum NoticeLevel { Hint, Note, Error }

// Which transient message the walk shows, and for how long. Time comes from the caller, so tests
// can drive it and a paused walk does not use up reading time.
//
//  * A message stays long enough to read comfortably: longer text stays longer.
//  * The next message waits until the one on screen has been read. Only a refusal interrupts.
//  * Only one message ever waits, the newest of those that matter most, and it is dropped once it is
//    old news. So messages can never pile up or play back a history.
//  * A hint is dropped even sooner: the moment it is no longer true, such as "aim at a trunk" once
//    the player does.
//  * The same text again keeps the box as it is and only restarts its time.
internal sealed class RackNotices
{
    // About 18 characters a second, a relaxed pace for someone who is also walking, after a moment
    // to notice the box. Then the message rests a while before it goes.
    internal const float Notice = 1.2f, PerCharacter = .055f, ShortestRead = 2.5f, LongestRead = 8, Rest = 2;
    // A waiting message older than this no longer describes what the player just did.
    internal const float Stale = 6, StaleHint = 3;
    // A long frame (a hitch, a pause) must not swallow a message.
    internal const float LongestFrame = .25f;
    // The answer usually arrives within a frame or two. Say "checking" only when it does not.
    internal const float SendingDelay = .6f;
    internal const string SendingText = "Checking with the Stand Map…";

    // Long enough to read once; the box is not replaced by an equal or lesser message before then.
    internal static float ReadTime(string text) =>
        Math.Clamp(Notice + PerCharacter * (text?.Length ?? 0), ShortestRead, LongestRead);
    internal static float ShowTime(string text) => ReadTime(text) + Rest;

    readonly struct Entry
    {
        public readonly string Text;
        public readonly NoticeLevel Level;
        public readonly float At;
        public readonly Func<bool> Applies;
        public Entry(string text, NoticeLevel level, float at, Func<bool> applies) => (Text, Level, At, Applies) = (text, level, at, applies);
    }

    float now, sendingFor;
    Entry? shown, waiting;

    public string Current => shown?.Text ?? (sendingFor >= SendingDelay ? SendingText : null);

    // applies: whether the message is still true, asked on every frame while waiting and for displayed mark confirmations.
    public void Post(string text, NoticeLevel level = NoticeLevel.Note, Func<bool> applies = null)
    {
        if (string.IsNullOrEmpty(text)) return;
        var next = new Entry(text, level, now, applies);
        if (shown is not Entry current) { shown = next; return; }
        if (current.Text == text)
        {
            // Clicking on at nothing may not hold back something that matters more.
            if (waiting is Entry held && held.Level > level) return;
            shown = new Entry(text, level > current.Level ? level : current.Level, now, applies);
            waiting = null;
        }
        else if (level == NoticeLevel.Error && current.Level != level || now - current.At >= ReadTime(current.Text))
        {
            shown = next;
            // Whatever waited is older than this message, and at most as urgent.
            if (waiting is Entry w && w.Level <= level) waiting = null;
        }
        else if (waiting is not Entry kept || level >= kept.Level) waiting = next;
    }

    // Once per HUD frame.
    public void Advance(float seconds, bool sending = false)
    {
        float step = Math.Clamp(seconds, 0, LongestFrame);
        now += step;
        sendingFor = sending ? sendingFor + step : 0;
        if (shown is not Entry current) return;
        // A swap or Undo can immediately contradict an earlier confirmation.
        bool replaced = current.Level == NoticeLevel.Note && current.Applies?.Invoke() == false;
        float age = now - current.At;
        if (waiting is Entry old && OutOfDate(old)) waiting = null;
        if (waiting is Entry next && (replaced || age >= ReadTime(current.Text)))
        {
            waiting = null;
            shown = new Entry(next.Text, next.Level, now, next.Applies);
            return;
        }
        if (replaced || age >= ShowTime(current.Text)) shown = null;
    }

    // A refusal is always worth reading.
    bool OutOfDate(Entry entry) => entry.Level != NoticeLevel.Error &&
        (now - entry.At > (entry.Level == NoticeLevel.Hint ? StaleHint : Stale) || entry.Applies?.Invoke() == false);
}
