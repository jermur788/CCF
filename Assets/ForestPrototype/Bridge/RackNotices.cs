using System;

// How urgent a walk message is. A higher level interrupts a lower one at once.
//   Note   a mark was confirmed; good news that can wait its turn
//   Hint   why the last click or key did nothing
//   Error  the Woodland Map declined a mark
internal enum NoticeLevel { Note, Hint, Error }

// Which transient message the walk shows, and for how long. Time comes from the caller, so tests
// can drive it and a paused walk does not use up reading time.
//
//  * A message stays long enough to read comfortably: longer text stays longer.
//  * The next message waits until the one on screen has been read, unless it is more urgent.
//  * Only one message ever waits, the newest of the most urgent, and it is dropped once it is old
//    news. So messages can never pile up or play back a history.
//  * The same text again keeps the box as it is and only restarts its time.
internal sealed class RackNotices
{
    // About 18 characters a second, a relaxed pace for someone who is also walking, after a moment
    // to notice the box. Then the message rests a while before it goes.
    internal const float Notice = 1.2f, PerCharacter = .055f, ShortestRead = 2.5f, LongestRead = 8, Rest = 2;
    // A waiting note or hint older than this no longer describes what the player just did.
    internal const float Stale = 6;
    // A long frame (a hitch, a pause) must not swallow a message.
    internal const float LongestFrame = .25f;
    // The answer usually arrives within a frame or two. Say "checking" only when it does not.
    internal const float SendingDelay = .6f;
    internal const string SendingText = "Checking with the Woodland Map…";

    // Long enough to read once; the box is not replaced by an equal or lesser message before then.
    internal static float ReadTime(string text) =>
        Math.Clamp(Notice + PerCharacter * (text?.Length ?? 0), ShortestRead, LongestRead);
    internal static float ShowTime(string text) => ReadTime(text) + Rest;

    readonly struct Entry
    {
        public readonly string Text;
        public readonly NoticeLevel Level;
        public readonly float At;
        public Entry(string text, NoticeLevel level, float at) => (Text, Level, At) = (text, level, at);
    }

    float now, sendingFor;
    Entry? shown, waiting;

    public string Current => shown?.Text ?? (sendingFor >= SendingDelay ? SendingText : null);

    public void Post(string text, NoticeLevel level = NoticeLevel.Note)
    {
        if (string.IsNullOrEmpty(text)) return;
        var next = new Entry(text, level, now);
        if (shown is not Entry current) { shown = next; return; }
        if (current.Text == text)
        {
            shown = new Entry(text, level > current.Level ? level : current.Level, now);
            waiting = null;
        }
        else if (level > current.Level || now - current.At >= ReadTime(current.Text))
        {
            shown = next;
            // Whatever waited is older than this message, and at most as urgent.
            if (waiting is Entry w && w.Level <= level) waiting = null;
        }
        else if (waiting is not Entry held || level >= held.Level) waiting = next;
    }

    // Once per HUD frame.
    public void Advance(float seconds, bool sending = false)
    {
        float step = Math.Clamp(seconds, 0, LongestFrame);
        now += step;
        sendingFor = sending ? sendingFor + step : 0;
        if (shown is not Entry current) return;
        float age = now - current.At;
        if (waiting is Entry next && age >= ReadTime(current.Text))
        {
            waiting = null;
            // A refusal is always worth reading. Anything else that waited too long is dropped.
            if (next.Level == NoticeLevel.Error || now - next.At <= Stale)
            {
                shown = new Entry(next.Text, next.Level, now);
                return;
            }
        }
        if (age >= ShowTime(current.Text)) shown = null;
    }
}
