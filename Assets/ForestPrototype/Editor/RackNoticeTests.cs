using NUnit.Framework;

// The walk's transient messages: long enough to read, never flickering, never piling up.
public sealed class RackNoticeTests
{
    const string Crop = "Crop Tree recorded in the draft.";
    const string Long = "This is a Crop Tree. Clear the blue ring before marking it to fell, then choose another tree from the draft Work Plan.";

    [Test]
    public void UndoAndResprayRetireOldMarkConfirmationsImmediately()
    {
        var notices = new RackNotices();
        string mark = "CropTree";
        notices.Post(Crop, applies: () => mark == "CropTree");
        mark = "HabitatTree";
        notices.Post("Habitat Tree", applies: () => mark == "HabitatTree");
        notices.Advance(.02f);
        Assert.That(notices.Current, Is.EqualTo("Habitat Tree"));
        mark = "";
        notices.Advance(.02f);
        Assert.That(notices.Current, Is.Null);
    }

    // Runs the clock at 60 frames a second and returns how long the text stayed on screen.
    static float Watch(RackNotices notices, float seconds, string text, bool sending = false)
    {
        float shown = 0;
        for (int i = 0; i < seconds * 60; i++)
        {
            notices.Advance(1 / 60f, sending);
            if (notices.Current == text) shown += 1 / 60f;
        }
        return shown;
    }

    [Test]
    public void AMessageStaysLongEnoughToReadAndLongerWhenItIsLonger()
    {
        float Shown(string text)
        {
            var notices = new RackNotices();
            notices.Post(text);
            Assert.That(notices.Current, Is.EqualTo(text), "shown at once");
            return Watch(notices, 30, text);
        }
        float brief = Shown("Mark cleared."), usual = Shown(Crop), lengthy = Shown(Long);
        Assert.That(brief, Is.GreaterThan(4), "longer than the old fixed 3.5 s, even for two words");
        Assert.That(usual, Is.GreaterThanOrEqualTo(brief));
        Assert.That(lengthy, Is.GreaterThan(usual + 3));
        // At a gentle 15 characters a second the longest refusal can still be read to its end.
        Assert.That(lengthy, Is.GreaterThan(Long.Length / 15f));
        Assert.That(lengthy, Is.LessThan(11), "but it does go");
    }

    [Test]
    public void TheNextMessageWaitsUntilTheFirstHasBeenRead()
    {
        var notices = new RackNotices();
        notices.Post(Crop);
        Watch(notices, 1, Crop);
        notices.Post("Mark cleared.");
        Assert.That(notices.Current, Is.EqualTo(Crop), "not overwritten");
        float rest = Watch(notices, RackNotices.ReadTime(Crop) - 1.1f, Crop);
        Assert.That(rest, Is.EqualTo(RackNotices.ReadTime(Crop) - 1.1f).Within(.05f), "steady for its whole reading time");
        Assert.That(Watch(notices, 15, "Mark cleared."), Is.EqualTo(RackNotices.ShowTime("Mark cleared.")).Within(.05f),
            "and the second then has its own full time");
        Assert.That(notices.Current, Is.Null);
    }

    [Test]
    public void ARefusalInterruptsAtOnceAndIsNotPushedOffByChatter()
    {
        const string refusal = "Habitat Trees are protected. Clear the white triangle first.";
        var notices = new RackNotices();
        notices.Post(Crop);
        notices.Advance(.1f);
        notices.Post(refusal, NoticeLevel.Error);
        Assert.That(notices.Current, Is.EqualTo(refusal));
        notices.Post("Aim at a trunk within 4 m.", NoticeLevel.Hint);
        notices.Post("Mark cleared.");
        Assert.That(Watch(notices, 3, refusal), Is.EqualTo(3).Within(.05f));
    }

    // Changed 2026-12-24 after review: a hint used to replace a confirmation at once, so a quick
    // second click hid "recorded in the draft". Now only a refusal interrupts.
    [Test]
    public void AQuickSecondClickLetsTheConfirmationBeRead()
    {
        const string marked = "Habitat recorded in the draft.", again = "Already marked Habitat.";
        foreach (bool stays in new[] { true, false })
        {
            var notices = new RackNotices();
            bool aiming = true;
            notices.Post(marked);
            float first = Watch(notices, .23f, marked);
            // Three impatient clicks on the same trunk, then either stay on it or look away.
            for (int click = 0; click < 3; click++)
            {
                notices.Post(again, NoticeLevel.Hint, () => aiming);
                Assert.That(notices.Current, Is.EqualTo(marked));
                first += Watch(notices, .1f, marked);
            }
            aiming = stays;
            notices.Advance(1 / 60f);
            aiming = true;
            float left = RackNotices.ReadTime(marked) - first;
            Assert.That(Watch(notices, left - .1f, marked), Is.EqualTo(left - .1f).Within(.04f), "steady on every frame of its reading time");
            float hint = Watch(notices, 20, again);
            if (stays) Assert.That(hint, Is.EqualTo(RackNotices.ShowTime(again)).Within(.1f), "then the hint, once");
            else Assert.That(hint, Is.Zero, "a hint about a trunk the player has left is gone for good");
            Assert.That(notices.Current, Is.Null);
        }
    }

    [Test]
    public void AHintNeverPushesAConfirmationOutOfTheQueue()
    {
        const string aim = "Aim at a trunk within 4 m.";
        var notices = new RackNotices();
        notices.Post(aim, NoticeLevel.Hint);
        notices.Post("Mark cleared.");
        notices.Post("Already marked Habitat.", NoticeLevel.Hint);
        Assert.That(notices.Current, Is.EqualTo(aim), "a hint has its reading time as well");
        // Clicking on at nothing may not hold the confirmation back.
        for (int click = 0; click < 4; click++)
        {
            Watch(notices, .5f, aim);
            notices.Post(aim, NoticeLevel.Hint);
        }
        Assert.That(Watch(notices, 1.5f, "Mark cleared."), Is.GreaterThan(.5f));
        Assert.That(Watch(notices, 20, "Already marked Habitat."), Is.Zero);
    }

    [Test]
    public void AHintThatWaitedTooLongIsDropped()
    {
        var notices = new RackNotices();
        notices.Post(Long, NoticeLevel.Error);
        Watch(notices, 1, Long);
        notices.Post("Aim at a trunk within 4 m.", NoticeLevel.Hint, () => true);
        Assert.That(Watch(notices, 20, "Aim at a trunk within 4 m."), Is.Zero, "it would come seven seconds after the click");
    }

    [Test]
    public void OldMessagesNeverPileUp()
    {
        var notices = new RackNotices();
        notices.Post("first");
        for (int i = 0; i < 20; i++) notices.Post("later " + i);
        Assert.That(notices.Current, Is.EqualTo("first"));
        Watch(notices, RackNotices.ReadTime("first") + .1f, "first");
        Assert.That(notices.Current, Is.EqualTo("later 19"), "only the newest waited");
        Watch(notices, 10, "later 19");
        Assert.That(notices.Current, Is.Null, "and nothing was queued behind it");

        // A note that waited behind a long refusal is old news by then. A second refusal is not.
        notices = new RackNotices();
        notices.Post(Long, NoticeLevel.Error);
        notices.Post("Mark cleared.");
        Assert.That(Watch(notices, 20, "Mark cleared."), Is.Zero);
        notices.Post(Long, NoticeLevel.Error);
        notices.Post("No mark to clear.", NoticeLevel.Error);
        notices.Post("Mark cleared.");
        Assert.That(Watch(notices, 20, "No mark to clear."), Is.GreaterThan(4));
    }

    [Test]
    public void RepeatingAMessageKeepsItSteadyAndRestartsItsTime()
    {
        var notices = new RackNotices();
        const string hint = "Aim at a trunk within 4 m.";
        float shown = 0;
        for (int click = 0; click < 5; click++)
        {
            notices.Post(hint, NoticeLevel.Hint);
            shown += Watch(notices, 2, hint);
        }
        Assert.That(shown, Is.EqualTo(10).Within(.1f), "never blinks while the same thing happens again");
        Assert.That(Watch(notices, 20, hint), Is.EqualTo(RackNotices.ShowTime(hint) - 2).Within(.1f), "and one copy, not five, runs out");
    }

    [Test]
    public void CheckingIsSaidOnlyWhenTheAnswerIsSlow()
    {
        var notices = new RackNotices();
        // The usual answer, back within a few frames, used to flash the box on every mark.
        Assert.That(Watch(notices, .3f, RackNotices.SendingText, sending: true), Is.Zero);
        notices.Advance(.02f);
        Assert.That(notices.Current, Is.Null);
        Assert.That(Watch(notices, 2, RackNotices.SendingText, sending: true), Is.GreaterThan(1.2f));
        notices.Post(Crop);
        Assert.That(Watch(notices, 2, Crop, sending: true), Is.EqualTo(2).Within(.05f), "never over a message being read");
    }

    [Test]
    public void APauseOrAHitchDoesNotSwallowAMessage()
    {
        var notices = new RackNotices();
        notices.Post(Crop);
        notices.Advance(60);
        Assert.That(notices.Current, Is.EqualTo(Crop));
        Assert.That(Watch(notices, 20, Crop), Is.GreaterThan(RackNotices.ShowTime(Crop) - .5f));
        // The closing message is the last thing the player reads; closing the window itself stays quick.
        Assert.That(StandaloneSessionMenu.NoticeTime(Long, windowClose: false), Is.GreaterThan(Long.Length / 15f));
        Assert.That(StandaloneSessionMenu.NoticeTime("Bye.", false), Is.GreaterThanOrEqualTo(3.5f));
        Assert.That(StandaloneSessionMenu.NoticeTime(Long, windowClose: true), Is.EqualTo(3.5f));
    }
}
