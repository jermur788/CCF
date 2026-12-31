using UnityEngine;
using UnityEngine.InputSystem;

[RequireComponent(typeof(CharacterController))]
public sealed class ForestPlayer : MonoBehaviour
{
    private const string BeechSpeciesId = "beech";
    private const string OakSpeciesId = "sessile-oak";
    [SerializeField] private Transform view;
    [SerializeField, Min(0.1f)] private float moveSpeed = 4f;
    [SerializeField, Min(0.1f)] private float runSpeed = 7f;
    [SerializeField, Min(0.1f)] private float jumpHeight = 1.2f;
    [SerializeField, Min(0.1f)] private float secondJumpHeight = 2f;
    private bool airJumpAvailable;
    private const float Gravity = 20f;
    [SerializeField, Min(0.01f)] private float mouseSensitivity = 0.12f;
    [SerializeField, Min(0.5f)] private float interactionDistance = 3.5f;
    [SerializeField, Range(18, 72)] private int promptFontSize = 36;
    [SerializeField, Min(0.1f)] private float swingCooldown = 0.45f;
    [SerializeField, Min(1)] private int maxCarriedWood = 20;
    // [D] gameplay calibration: biological stem volume converts to carried wood units here,
    // keeping Forestry's biological numbers separate from the survival economy.
    [SerializeField, Min(0.01f)] private float cubicMetersPerWoodUnit = 0.1f;
    [SerializeField] private int carriedWood = 0;
    [Header("Planting")]
    [Tooltip("Species offered by the planting hotbar. Add future plantable species here instead of assigning another permanent key.")]
    [SerializeField] private string[] plantingSpeciesIds = { BeechSpeciesId, OakSpeciesId };
    // Shop item IDs are Scenario One stock; species IDs above remain Survival's
    // separate free-planting hotbar, and are never overwritten with shop items.
    private string[] plantingItemIds = System.Array.Empty<string>();
    [Header("Regeneration Uprooting")]
    [Tooltip("[D] Seconds required to pull up the sparsest regeneration cohort.")]
    [SerializeField, Min(0.1f)] private float uprootMinDuration = 1f;
    [Tooltip("[D] Seconds required to pull up a cohort at its species maximum density.")]
    [SerializeField, Min(0.1f)] private float uprootMaxDuration = 5f;
    private ClearancePreview clearancePreview;
    public ClearancePreview Clearance => clearancePreview;
    private CharacterController controller;
    private float pitch;
    private float verticalSpeed;
    // The hills of a rack walk. Null on flat ground and in every other scenario, which then walk as they always have.
    private RackTerrain hills;
    private float usualSlopeLimit;
    // How far the round foot of the body stands above the ground on a slope. The eyes go down by as much.
    private float rideHeight;
    private Vector3 EyeRest => defaultCameraLocalPos + Vector3.down * rideHeight;
    private bool isLookingAtTree;
    private ForestTree aimedTree;
    private ScenarioWindthrowVisual aimedWindthrow;
    private bool isAimingGround;
    private Vector3 aimedSurfacePoint;
    private ForestEcologyController aimedEcology;
    private bool isPlantingMode;
    private int selectedPlantingSpeciesIndex;
    private RegenerationQueryResult aimedRegeneration;
    private int aimedRegenerationCellIndex = -1;
    private string selectedRegenerationSpeciesId = "";
    private int selectedRegenerationIndex = -1;
    private bool isUprooting;
    private bool uprootNeedsRelease;
    private float uprootProgress;
    private float uprootDuration;
    private int uprootTargetCellIndex = -1;
    private string uprootTargetSpeciesId = "";
    private TreeSpeciesDefinition uprootTargetSpecies;
    private Vector3 uprootTargetPoint;
    private bool isInspecting;
    private ForestTree inspectedTree;
    private ForestEcologyController inspectedTreeEcology;
    private ForestTreeMarkingManager inspectedTreeMarking;
    private readonly RaycastHit[] hitBuffer = new RaycastHit[16];
    private string inspectedTreeName = "";
    private float inspectedTreeHeight;
    private float inspectedTreeDiameter;
    private float lastChopTime = -1f;
    private float lookPixelsSinceRecentre;
    private float secondsSinceRecentre;
    private float secondsSinceEdgeStall;
    private int recentreGraceFrames;
    private float chopImpactTimer;
    private Vector3 defaultCameraLocalPos = new Vector3(0f, 1.65f, 0f);
    private string lastHarvestMessage = "";
    private float messageTimer;
    private GUIStyle promptStyle;
    private GUIStyle cardTitleStyle;
    private GUIStyle cardBodyStyle;
    private GUIStyle cardFooterStyle;
    private GUIStyle hudLabelStyle;
    private GUIStyle hudValueStyle;
    private GUIStyle notificationStyle;
    private GUIStyle plantingHotbarStyle;

    public int MaxCarriedWood => maxCarriedWood + BuiltCapacityBonus();
    // Read-only view for other systems (the marking HUD hides its prompt while
    // the inspection card covers the crosshair).
    public bool IsInspecting => isInspecting;
    public float LookPitch => pitch;
    internal Vector2 RackLook(Vector2 delta) => RackPreferences.Look(delta, mouseSensitivity);

    // The engine can make ground of up to 64 degrees, and it is all part of the rack, so every slope can be climbed.
    // The limit stays below a trunk, which is close to upright.
    internal void WalkOn(RackTerrain ground)
    {
        if (!controller) controller = GetComponent<CharacterController>();
        if (hills == null) usualSlopeLimit = controller.slopeLimit;
        hills = ground;
        rideHeight = 0;
        controller.slopeLimit = ground == null ? usualSlopeLimit : Mathf.Clamp(ground.Steepest + 10, usualSlopeLimit, 80);
        if (ground == null) return;
        // Stand on the ground now, eyes and all: the walk aims its first look from here, and the next frame is seen.
        StepOverHills(Vector3.zero);
        rideHeight = StandingRide();
        view.localPosition = EyeRest;
    }

    internal bool Hilly => hills != null;

    // One frame of walking, jumping and falling, on foot or with the tablet up. `pace` is the level speed asked for.
    internal void Travel(Vector3 pace, bool jumpPressed, float seconds)
    {
        bool grounded = controller.isGrounded && verticalSpeed <= 0f;
        if (grounded)
        {
            verticalSpeed = -2f;
            airJumpAvailable = false;
        }
        if (jumpPressed)
        {
            if (grounded)
            {
                verticalSpeed = Mathf.Sqrt(2f * Gravity * jumpHeight);
                airJumpAvailable = true;
            }
            else if (airJumpAvailable)
            {
                // One fresh upward impulse per jump; landing resets the allowance.
                verticalSpeed = Mathf.Sqrt(2f * Gravity * secondJumpHeight);
                airJumpAvailable = false;
            }
        }
        verticalSpeed = Mathf.Max(verticalSpeed - Gravity * seconds, -40f);
        Vector3 from = transform.position;
        CollisionFlags collisions;
        if (hills != null && controller.isGrounded && verticalSpeed <= 0f)
            collisions = StepOverHills(pace * seconds);
        else
        {
            pace.y = verticalSpeed;
            collisions = controller.Move(pace * seconds);
        }
        if (hills != null && seconds > 0) CarryEyes((transform.position - from) / seconds, seconds);
        if ((collisions & CollisionFlags.Above) != 0 && verticalSpeed > 0f)
            verticalSpeed = 0f;
    }

    // One step over hilly ground. `pace` is the level distance to walk in this frame. The step runs along the slope,
    // so a hill is walked at the same speed as flat ground, up, down and across. Then the body settles back onto the
    // ground: without that it would leave the slope at each downhill step, fall, and bounce the view.
    private CollisionFlags StepOverHills(Vector3 pace)
    {
        Vector3 up = hills.Up(transform.position.x, transform.position.z);
        float rise = -(up.x * pace.x + up.z * pace.z) / up.y, level = pace.magnitude;
        float share = level > 0 ? level / Mathf.Sqrt(level * level + rise * rise) : 0;
        CollisionFlags touched = level > 0 ? controller.Move(new Vector3(pace.x, rise, pace.z) * share) : CollisionFlags.None;
        float above = transform.position.y - hills.Height(transform.position.x, transform.position.z);
        return touched | controller.Move(Vector3.down * Mathf.Clamp(above + .05f, .05f, SettleMetres));
    }
    private const float SettleMetres = .6f;

    // A capsule touches a slope with its side, so its lowest point hangs in the air: 5 cm at 30 degrees, 40 cm on
    // the steepest ground there is. The eyes go down by that, so that they stay as high as on flat ground.
    private float StandingRide()
    {
        float above = transform.position.y - hills.Height(transform.position.x, transform.position.z);
        float most = (controller.radius + controller.skinWidth) * (1 / Mathf.Cos(hills.Steepest * Mathf.Deg2Rad) - 1) + .03f;
        return Mathf.Clamp(above - controller.skinWidth, 0, most);
    }

    // Keep the eyes at their height after a move. On the ground that is exact. In the air, nothing needs correcting
    // yet, but the slope at the landing place asks for another correction than the one at the take-off. So look where
    // this jump will come down, and change over evenly on the way: then nothing is left to correct at the landing.
    // Close over a brow the eyes may not dip either: they are never lower over the ground than when standing on it.
    private void CarryEyes(Vector3 velocity, float seconds)
    {
        float standing = StandingRide();
        if (controller.isGrounded) rideHeight = standing;
        else
        {
            var (left, ride) = Landing(velocity);
            rideHeight = Mathf.Min(standing, Mathf.Lerp(rideHeight, ride, seconds / (seconds + left)));
        }
        view.localPosition = EyeRest;
    }

    // How long the body still has in the air, and how high it will then stand over the ground under its middle.
    private (float seconds, float ride) Landing(Vector3 velocity)
    {
        const float step = .02f;
        float ball = controller.radius + controller.skinWidth, most = ball * (1 / Mathf.Cos(hills.Steepest * Mathf.Deg2Rad) - 1);
        // How far the body is from the ground at a place. The exact answer matters only close to the ground.
        float Gap(Vector3 at)
        {
            float above = at.y - hills.Height(at.x, at.z);
            return above > most ? above : above - hills.Ride(at.x, at.z, ball);
        }
        Vector3 p = transform.position + Vector3.down * controller.skinWidth;
        float time = 0, gap = Gap(p);
        while (gap > 0 && time < 5)
        {
            velocity.y -= Gravity * step;
            float next = Gap(p + velocity * step), part = next > 0 ? 1 : gap / (gap - next);
            p += velocity * (step * part);
            time += step * part;
            gap = next;
        }
        return (time, hills.Ride(p.x, p.z, ball));
    }

    // A reference preview changes view direction only. The caller stores the
    // player's original yaw/pitch and restores them when returning to the run.
    public void LookToward(Vector3 worldPoint)
    {
        if (view == null) return;
        Vector3 direction = worldPoint - view.position;
        float horizontal = new Vector2(direction.x, direction.z).magnitude;
        if (horizontal <= 0.001f) return;
        transform.rotation = Quaternion.LookRotation(new Vector3(direction.x, 0f, direction.z));
        pitch = Mathf.Clamp(-Mathf.Atan2(direction.y, horizontal) * Mathf.Rad2Deg, -85f, 85f);
        view.localRotation = Quaternion.Euler(pitch, 0f, 0f);
    }

    public void RestoreLook(Quaternion yaw, float restoredPitch)
    {
        transform.rotation = yaw;
        pitch = Mathf.Clamp(restoredPitch, -85f, 85f);
        if (view != null)
            view.localRotation = Quaternion.Euler(pitch, 0f, 0f);
    }
    public float EffectiveSwingCooldown => Mathf.Max(0.15f, swingCooldown - BuiltSwingCooldownReduction());

    // Built structures can raise the carrying limit and speed up axe recovery;
    // both bonuses are derived from built objects so they survive save/load
    // without their own save fields.
    private int BuiltCapacityBonus()
    {
        int bonus = 0;
        foreach (ForestBuildable buildable in Object.FindObjectsByType<ForestBuildable>())
        {
            if (buildable != null && buildable.IsBuilt)
                bonus += buildable.CarriedWoodCapacityBonus;
        }
        return bonus;
    }

    private float BuiltSwingCooldownReduction()
    {
        float reduction = 0f;
        foreach (ForestBuildable buildable in Object.FindObjectsByType<ForestBuildable>())
        {
            if (buildable != null && buildable.IsBuilt)
                reduction += buildable.SwingCooldownReduction;
        }
        return reduction;
    }
    public int CarriedWood => carriedWood;
    public int FreeWoodCapacity => Mathf.Max(0, MaxCarriedWood - carriedWood);

    public bool CanCarryWood(int amount)
    {
        return amount >= 0 && carriedWood + amount <= MaxCarriedWood;
    }

    // Survival-side conversion: biological stem volume -> carried wood units.
    // Floor 3 keeps very young trees worth a stroke; the ceiling 24 [D] lets
    // volume differentiate again (the old 3..10 clamp made every tree above
    // ~1 m3 give the same 10). A 24-unit trunk needs the Timber Sledge upgrade
    // (capacity 35) or a big empty inventory to collect in one stroke.
    private int TimberUnits(ForestTree tree)
    {
        return Mathf.Clamp(Mathf.RoundToInt(tree.BiologicalStemVolumeM3 / cubicMetersPerWoodUnit), 3, 24);
    }

    public int TryAddWood(int amount)
    {
        if (amount <= 0)
            return 0;
        int added = Mathf.Min(amount, FreeWoodCapacity);
        carriedWood += added;
        return added;
    }

    public bool TrySpendWood(int amount)
    {
        if (amount <= 0 || carriedWood < amount)
            return false;
        carriedWood -= amount;
        return true;
    }

    // Used by save loading so legacy over-capacity saves keep every unit.
    public void RestoreCarriedWood(int amount)
    {
        carriedWood = Mathf.Max(0, amount);
    }

    private void Awake()
    {
        controller = GetComponent<CharacterController>();
        clearancePreview = GetComponent<ClearancePreview>() ?? gameObject.AddComponent<ClearancePreview>();
        if (view == null)
        {
            Debug.LogError("ForestPlayer requires a camera transform.", this);
            enabled = false;
        }
        else
        {
            defaultCameraLocalPos = view.localPosition;
        }
    }

    private void OnEnable()
    {
        SetCursor(true);
        // Locking warps the pointer to the window centre; the resulting delta
        // spike must not rotate the view at the start of a session.
        recentreGraceFrames = 2;
    }
    private void OnDisable() { clearancePreview?.Clear(); SetCursor(false); }
    private void OnApplicationFocus(bool focused)
    {
        if (!focused) SetCursor(false);
    }

    private static void SetCursor(bool locked)
    {
        Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
        Cursor.visible = !locked;
    }

    private ScenarioOneUiRoot uiRoot;

    private bool PointerOverUiButton(Mouse mouse)
    {
        if (uiRoot == null) uiRoot = Object.FindFirstObjectByType<ScenarioOneUiRoot>();
        return uiRoot != null && uiRoot.IsOverButton(mouse.position.ReadValue());
    }

    private void Update()
    {
        var keyboard = Keyboard.current;
        var mouse = Mouse.current;
        bool capturedThisFrame = false, pressedOnButton = false;
        // In walk-the-stand mode Esc belongs to the pause menu, which frees and retakes the mouse itself.
        if (keyboard != null && keyboard.escapeKey.wasPressedThisFrame && !WalkTheStand.Active)
        {
            // Escape cancels an extraction rack (the rack tool leaves itself) without freeing the mouse, as it does for planting mode.
            if (RackTool.AnyActive || RackTool.EscapeFrame == Time.frameCount)
            { }
            else if (isPlantingMode)
                ExitPlantingMode();
            else if (isInspecting)
                isInspecting = false;
            else
                SetCursor(false);
        }
        else if (Application.isFocused && mouse != null && mouse.leftButton.wasPressedThisFrame)
        {
            // With the mouse free, a press on a HUD button belongs to that button. Taking the mouse back on the press would leave the
            // button without its release, so Map, Objectives and Help did nothing when clicked; the press also must not inspect the
            // tree behind the button.
            pressedOnButton = Cursor.lockState != CursorLockMode.Locked && PointerOverUiButton(mouse);
            if (!pressedOnButton)
            {
                capturedThisFrame = Cursor.lockState != CursorLockMode.Locked;
                SetCursor(true);
                // The lock warp produces a delta spike on the next frame or two;
                // suppress it so clicking to capture never throws the view.
                if (capturedThisFrame)
                    recentreGraceFrames = 2;
            }
        }

        bool interactPressed = (keyboard != null && keyboard.eKey.wasPressedThisFrame) ||
                               (mouse != null && mouse.leftButton.wasPressedThisFrame && !capturedThisFrame && !pressedOnButton);
        // The spray marker owns its click; inspecting must not also run on a successful/invalid spray.
        if (ForestTreeMarkingManager.Instance != null && ForestTreeMarkingManager.Instance.RackSprayEquipped)
            interactPressed = false;
        bool harvestPressed = keyboard != null && keyboard.fKey.wasPressedThisFrame;
        bool plantPressed = keyboard != null && keyboard.gKey.wasPressedThisFrame;
        bool plantingSlot1Pressed = keyboard != null && keyboard.digit1Key.wasPressedThisFrame;
        bool plantingSlot2Pressed = keyboard != null && keyboard.digit2Key.wasPressedThisFrame;
        bool uprootHeld = keyboard != null && keyboard.uKey.isPressed;
        bool cycleRegenerationPressed = keyboard != null && keyboard.rKey.wasPressedThisFrame;
        // Felling, planting and clearance are planned in the Work Plan, which walk-the-stand mode does not open.
        if (WalkTheStand.Active)
            harvestPressed = plantPressed = plantingSlot1Pressed = plantingSlot2Pressed = uprootHeld = cycleRegenerationPressed = false;

        if (messageTimer > 0f)
        {
            messageTimer -= Time.deltaTime;
        }

        if (chopImpactTimer > 0f)
        {
            chopImpactTimer -= Time.deltaTime;
            view.localPosition = EyeRest + Random.insideUnitSphere * 0.035f;
        }
        else if (view != null)
        {
            view.localPosition = EyeRest;
        }

        Vector2 movement = Vector2.zero;
        bool jumpPressed = false;
        bool running = false;
        if (Application.isFocused && Cursor.lockState == CursorLockMode.Locked)
        {
            if (keyboard != null)
            {
                movement.x = (keyboard.dKey.isPressed ? 1f : 0f) - (keyboard.aKey.isPressed ? 1f : 0f);
                movement.y = (keyboard.wKey.isPressed ? 1f : 0f) - (keyboard.sKey.isPressed ? 1f : 0f);
                movement = Vector2.ClampMagnitude(movement, 1f);
                jumpPressed = keyboard.spaceKey.wasPressedThisFrame;
                running = keyboard.leftShiftKey.isPressed || keyboard.rightShiftKey.isPressed;
            }
            if (mouse != null && !capturedThisFrame)
            {
                // Mouse delta is already a per-frame displacement; do not multiply by deltaTime.
                Vector2 rawDelta = mouse.delta.ReadValue();
                bool inRecentreGrace = recentreGraceFrames > 0;
                if (inRecentreGrace)
                {
                    recentreGraceFrames--;
                    // A warp is reported as a delta on the next frame or two, and
                    // the OS can split it across frames, so every delta inside
                    // the grace window is discarded. Two frames is imperceptible.
                    rawDelta = Vector2.zero;
                }

                Vector2 look = RackSession.Requested ? RackLook(rawDelta) : rawDelta * mouseSensitivity;
                transform.Rotate(0f, look.x, 0f);
                pitch = Mathf.Clamp(pitch - look.y, -85f, 85f);
                view.localRotation = Quaternion.Euler(pitch, 0f, 0f);
                lookPixelsSinceRecentre += rawDelta.magnitude;

                // On some Linux setups a locked cursor stops producing deltas once the
                // pointer reaches a screen edge. Recentre only when that stall is
                // actually happening: the pointer has drifted to the edge AND the
                // deltas have gone quiet for a moment. The old unconditional
                // two-second warp yanked the cursor back to the game window even
                // while the player was reading or resting.
                secondsSinceRecentre += Time.deltaTime;
                Vector2 pointerPos = mouse.position.ReadValue();
                bool nearEdge = pointerPos.x < 24f || pointerPos.y < 24f ||
                                pointerPos.x > Screen.width - 24f || pointerPos.y > Screen.height - 24f;
                if (rawDelta.magnitude < 0.5f)
                    secondsSinceEdgeStall += Time.deltaTime;
                else
                    secondsSinceEdgeStall = 0f;
                bool crossedPixelBudget = lookPixelsSinceRecentre >= Mathf.Min(Screen.width, Screen.height) * 0.25f;
                if (crossedPixelBudget || (nearEdge && secondsSinceEdgeStall >= 1.5f && secondsSinceRecentre >= 1.5f))
                {
                    lookPixelsSinceRecentre = 0f;
                    secondsSinceRecentre = 0f;
                    secondsSinceEdgeStall = 0f;
                    mouse.WarpCursorPosition(new Vector2(Screen.width * 0.5f, Screen.height * 0.5f));
                    recentreGraceFrames = 2;
                }
            }
        }

        float speed = running ? runSpeed : moveSpeed;
        Travel((transform.right * movement.x + transform.forward * movement.y) * speed, jumpPressed, Time.deltaTime);

        if (RackSession.Requested) return;
        UpdateTreeInspection(interactPressed, harvestPressed, plantPressed, plantingSlot1Pressed,
            plantingSlot2Pressed, uprootHeld, cycleRegenerationPressed);
    }

    private void UpdateTreeInspection(bool interactPressed, bool harvestPressed,
        bool plantPressed, bool plantingSlot1Pressed, bool plantingSlot2Pressed,
        bool uprootHeld, bool cycleRegenerationPressed)
    {
        isLookingAtTree = false;
        aimedTree = null;
        aimedWindthrow = null;
        isAimingGround = false;
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        // While an extraction rack is being aimed, the click and the other forest actions belong to the rack tool.
        if (RackTool.AnyActive)
        {
            interactPressed = false; harvestPressed = false; plantPressed = false; uprootHeld = false;
            isInspecting = false;
            if (isPlantingMode) ExitPlantingMode();
        }
        if (plantPressed && !isPlantingMode && scenario != null)
            EnterPlantingMode();

        if (isPlantingMode)
        {
            if (scenario != null)
                RefreshPlantingInventory(scenario);
            if (plantingSlot1Pressed)
                SelectPlantingSpecies(0);
            else if (plantingSlot2Pressed)
                SelectPlantingSpecies(1);
            else if (cycleRegenerationPressed)
                CyclePlantingSpecies();
        }

        if (view == null || Cursor.lockState != CursorLockMode.Locked)
        {
            isInspecting = false;
            clearancePreview?.Clear();
            ClearAimedRegeneration();
            CancelUprooting();
            return;
        }

        // Cast a ray forward from the camera's eye position, ignoring the player's own collider
        int hitCount = Physics.RaycastNonAlloc(view.position, view.forward, hitBuffer, interactionDistance);
        bool found = false;
        RaycastHit nearest = default;
        for (int i = 0; i < hitCount; i++)
        {
            RaycastHit candidate = hitBuffer[i];
            Transform candidateTransform = candidate.collider.transform;
            if (candidateTransform == transform || candidateTransform.IsChildOf(transform))
                continue;
            // Habitat and cohort displays are not ground/overstorey targets.
            if (candidate.collider.GetComponentInParent<ScenarioWindthrowVisual>() == null
                && (candidate.collider.GetComponentInParent<ScenarioHabitatVisuals>() != null
                    || (candidate.collider.GetComponentInParent<ForestEcologyController>() != null
                        && candidate.collider.GetComponentInParent<ForestTree>() == null))) continue;
            if (!found || candidate.distance < nearest.distance)
            {
                nearest = candidate;
                found = true;
            }
        }

        if (found)
        {
            aimedWindthrow = nearest.collider.GetComponentInParent<ScenarioWindthrowVisual>();
            ForestTree tree = nearest.collider.GetComponentInParent<ForestTree>();
            if (tree != null)
            {
                isLookingAtTree = true;
                aimedTree = tree;
            }
        }

        // Planting needs the aimed ground surface, not a tree: accept flat,
        // upward-facing non-tree, non-structure surfaces within reach.
        isAimingGround = found && !isLookingAtTree && aimedWindthrow == null
            && Vector3.Dot(nearest.normal, Vector3.up) > 0.7f
            && nearest.collider.GetComponentInParent<ForestBuildable>() == null;
        if (isAimingGround)
        {
            aimedSurfacePoint = nearest.point;
            RefreshAimedRegeneration();
        }
        else
        {
            ClearAimedRegeneration();
        }

        if (!isPlantingMode && cycleRegenerationPressed && isAimingGround && aimedRegeneration.Success
            && aimedRegeneration.Cohorts.Count > 1)
            CycleRegenerationSelection();
        if (!WalkTheStand.Active && scenario != null && !scenario.AnyPanelOpen && !scenario.ReferencePreviewActive && !isInspecting && isAimingGround && !RackTool.AnyActive)
        {
            ForestEcologyController ecology = Object.FindFirstObjectByType<ForestEcologyController>();
            int index = ecology != null ? ecology.GetCellIndex(aimedSurfacePoint) : -1;
            if (index >= 0)
                clearancePreview.Show(scenario.QueryClearance(isPlantingMode
                    ? ClearanceFootprint.Planting(aimedSurfacePoint) : ClearanceFootprint.Cell(ecology, index)));
            else clearancePreview.Clear();
        }
        else clearancePreview?.Clear();
        UpdateUprooting(!isPlantingMode && uprootHeld, Time.deltaTime);

        // If inspecting, close card if player steps or looks too far away
        if (isPlantingMode && scenario != null && isAimingGround && interactPressed)
        {
            PlantSelectedSpeciesAt(aimedSurfacePoint);
        }
        else if (isInspecting)
        {
            if (inspectedTree == null || inspectedTree.IsBiologicallyDead || Vector3.Distance(view.position, inspectedTree.InteractionPoint) > interactionDistance + 1.5f)
            {
                isInspecting = false;
            }
            else if (harvestPressed && inspectedTree.CanChop)
            {
                TryHarvestInteraction(inspectedTree);
            }
            else if (interactPressed)
            {
                isInspecting = false;
            }
        }
        else if (isLookingAtTree && aimedTree != null)
        {
            if (harvestPressed && aimedTree.CanChop)
            {
                ExitPlantingMode();
                TryHarvestInteraction(aimedTree);
            }
            else if (interactPressed)
            {
                ExitPlantingMode();
                InspectTree(aimedTree);
            }
        }
        else if (plantPressed && isAimingGround && scenario == null)
        {
            if (!isPlantingMode)
                EnterPlantingMode();
            else
            {
                PlantSelectedSpeciesAt(aimedSurfacePoint);
                RefreshAimedRegeneration();
            }
        }
    }

    private void EnterPlantingMode()
    {
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        if (scenario != null)
        {
            plantingItemIds = scenario.ReadyPlantingItemIds();
            if (plantingItemIds.Length == 0)
            {
                lastHarvestMessage = "No saplings in stock. Purchase stock first.";
                messageTimer = 2.5f;
                return;
            }
            selectedPlantingSpeciesIndex = 0;
            isPlantingMode = true;
            CancelUprooting();
            return;
        }
        if (plantingSpeciesIds == null || plantingSpeciesIds.Length == 0)
        {
            lastHarvestMessage = "No species are available for planting.";
            messageTimer = 2.5f;
            return;
        }
        selectedPlantingSpeciesIndex = Mathf.Clamp(selectedPlantingSpeciesIndex, 0, plantingSpeciesIds.Length - 1);
        isPlantingMode = true;
        CancelUprooting();
    }

    private void ExitPlantingMode()
    {
        isPlantingMode = false;
        plantingItemIds = System.Array.Empty<string>();
    }

    private string[] ActivePlantingIds() => Object.FindFirstObjectByType<ScenarioOneManager>() != null
        ? plantingItemIds : plantingSpeciesIds;

    private void RefreshPlantingInventory(ScenarioOneManager scenario)
    {
        string selected = SelectedPlantingSpeciesId();
        plantingItemIds = scenario.ReadyPlantingItemIds();
        if (plantingItemIds.Length == 0)
        {
            ExitPlantingMode();
            return;
        }
        int index = System.Array.IndexOf(plantingItemIds, selected);
        selectedPlantingSpeciesIndex = index >= 0 ? index : 0;
    }

    private void SelectPlantingSpecies(int index)
    {
        if (!isPlantingMode || index < 0 || index >= ActivePlantingIds().Length)
            return;
        selectedPlantingSpeciesIndex = index;
    }

    private void CyclePlantingSpecies()
    {
        if (!isPlantingMode || ActivePlantingIds().Length <= 1)
            return;
        selectedPlantingSpeciesIndex = (selectedPlantingSpeciesIndex + 1) % ActivePlantingIds().Length;
    }

    private string SelectedPlantingSpeciesId()
    {
        string[] ids = ActivePlantingIds();
        if (ids == null || ids.Length == 0)
            return "";
        selectedPlantingSpeciesIndex = Mathf.Clamp(selectedPlantingSpeciesIndex, 0, ids.Length - 1);
        return ids[selectedPlantingSpeciesIndex];
    }

    private TreeSpeciesDefinition ResolvePlantingSpecies(string speciesId)
    {
        ForestTreeSpawner spawner = Object.FindFirstObjectByType<ForestTreeSpawner>();
        return spawner != null ? spawner.ResolveSpecies(speciesId) : null;
    }

    private string PlantingSpeciesDisplayName(int index)
    {
        string[] ids = ActivePlantingIds();
        if (ids == null || index < 0 || index >= ids.Length)
            return "Unavailable";
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        if (scenario != null)
            return scenario.Definition?.FindShopEntry(ids[index])?.displayName ?? ids[index];
        TreeSpeciesDefinition species = ResolvePlantingSpecies(ids[index]);
        return species != null ? species.DisplayName : ids[index];
    }

    private void PlantSelectedSpeciesAt(Vector3 groundPoint)
    {
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        if (scenario != null)
        {
            string itemId = SelectedPlantingSpeciesId();
            if (scenario.TryDesignateExactPlanting(itemId, groundPoint))
            {
                lastHarvestMessage = "Planting marker placed. Approve it in the Work Plan.";
                RefreshPlantingInventory(scenario);
            }
            else
            {
                lastHarvestMessage = scenario.Feedback;
            }
            messageTimer = 3.5f;
            return;
        }
        PlantSpeciesAt(SelectedPlantingSpeciesId(), groundPoint);
    }

    private void RefreshAimedRegeneration()
    {
        if (aimedEcology == null)
            aimedEcology = Object.FindFirstObjectByType<ForestEcologyController>();
        RegenerationQueryResult refreshed = aimedEcology != null
            ? aimedEcology.QueryRegeneration(aimedSurfacePoint)
            : RegenerationQueryResult.Failed(RegenerationQueryOutcome.OutsideEcologyArea,
                "No ecology is available.");

        int previousCell = aimedRegenerationCellIndex;
        string previousSpecies = selectedRegenerationSpeciesId;
        aimedRegeneration = refreshed;
        aimedRegenerationCellIndex = refreshed.CellIndex;

        if (!refreshed.Success || refreshed.Cohorts.Count == 0)
        {
            selectedRegenerationIndex = -1;
            selectedRegenerationSpeciesId = "";
            if (isUprooting)
                CancelUprooting();
            return;
        }

        int selected = -1;
        if (previousCell == refreshed.CellIndex && !string.IsNullOrEmpty(previousSpecies))
        {
            for (int i = 0; i < refreshed.Cohorts.Count; i++)
            {
                if (refreshed.Cohorts[i].SpeciesId == previousSpecies)
                {
                    selected = i;
                    break;
                }
            }
        }
        if (selected < 0)
            selected = 0;

        selectedRegenerationIndex = selected;
        selectedRegenerationSpeciesId = refreshed.Cohorts[selected].SpeciesId;
        if (isUprooting && (previousCell != refreshed.CellIndex
            || uprootTargetSpeciesId != selectedRegenerationSpeciesId))
            CancelUprooting();
    }

    private void ClearAimedRegeneration()
    {
        aimedRegeneration = default;
        aimedRegenerationCellIndex = -1;
        selectedRegenerationIndex = -1;
        selectedRegenerationSpeciesId = "";
    }

    private void CycleRegenerationSelection()
    {
        if (!aimedRegeneration.Success || aimedRegeneration.Cohorts.Count <= 1)
            return;
        selectedRegenerationIndex = (selectedRegenerationIndex + 1) % aimedRegeneration.Cohorts.Count;
        selectedRegenerationSpeciesId = aimedRegeneration.Cohorts[selectedRegenerationIndex].SpeciesId;
        CancelUprooting();
    }

    private bool TryGetSelectedRegeneration(out RegenerationCohortInfo selected)
    {
        selected = default;
        if (!aimedRegeneration.Success || selectedRegenerationIndex < 0
            || selectedRegenerationIndex >= aimedRegeneration.Cohorts.Count)
            return false;
        RegenerationCohortInfo candidate = aimedRegeneration.Cohorts[selectedRegenerationIndex];
        if (candidate.Species == null || candidate.Density <= 0f
            || candidate.SpeciesId != selectedRegenerationSpeciesId)
            return false;
        selected = candidate;
        return true;
    }

    private void UpdateUprooting(bool held, float deltaTime)
    {
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        if (scenario != null)
        {
            CancelUprooting();
            if (!held)
                uprootNeedsRelease = false;
            else if (!uprootNeedsRelease)
            {
                if (!isPlantingMode && isAimingGround && clearancePreview != null && clearancePreview.Targets != null && clearancePreview.Targets.HasTargets)
                {
                    bool created = scenario.TryDesignateVegetationClearance(clearancePreview.Targets.Footprint.CellIndex);
                    lastHarvestMessage = created
                        ? "Marked competing vegetation clearance. Review and approve in Work Plan."
                        : scenario.Feedback;
                }
                else
                    lastHarvestMessage = "Aim at ground with competing vegetation to plan clearance.";
                messageTimer = 3.5f;
                uprootNeedsRelease = true;
            }
            return;
        }
        if (!held)
        {
            uprootNeedsRelease = false;
            CancelUprooting();
            return;
        }
        if (uprootNeedsRelease)
            return;
        if (isInspecting || isLookingAtTree || !isAimingGround || aimedEcology == null
            || !TryGetSelectedRegeneration(out RegenerationCohortInfo selected))
        {
            CancelUprooting();
            return;
        }

        if (!isUprooting)
        {
            float densityFraction = selected.Density / Mathf.Max(0.01f, selected.Species.RegenDensityMax);
            float minimum = Mathf.Max(0.1f, Mathf.Min(uprootMinDuration, uprootMaxDuration));
            float maximum = Mathf.Max(minimum, Mathf.Max(uprootMinDuration, uprootMaxDuration));
            uprootDuration = minimum + (maximum - minimum) * Mathf.Clamp01(densityFraction);
            uprootProgress = 0f;
            uprootTargetCellIndex = aimedRegenerationCellIndex;
            uprootTargetSpeciesId = selected.SpeciesId;
            uprootTargetSpecies = selected.Species;
            uprootTargetPoint = aimedSurfacePoint;
            isUprooting = true;
        }

        bool targetStillValid = aimedRegenerationCellIndex == uprootTargetCellIndex
            && selectedRegenerationSpeciesId == uprootTargetSpeciesId
            && selected.Species == uprootTargetSpecies;
        if (!targetStillValid)
        {
            CancelUprooting();
            return;
        }

        uprootProgress += Mathf.Max(0f, deltaTime);
        if (uprootProgress < uprootDuration)
            return;

        // Latch before calling Forestry so one continuous hold can complete
        // exactly once. A new cohort requires a fresh button press.
        uprootNeedsRelease = true;
        isUprooting = false;
        UprootingResult result = aimedEcology.TryUprootRegeneration(uprootTargetPoint, uprootTargetSpecies);
        lastHarvestMessage = result.Message;
        messageTimer = 3.5f;
        ResetUprootingProgress();
        RefreshAimedRegeneration();
    }

    private void CancelUprooting()
    {
        if (!isUprooting && uprootProgress <= 0f)
            return;
        isUprooting = false;
        ResetUprootingProgress();
    }

    private void ResetUprootingProgress()
    {
        uprootProgress = 0f;
        uprootDuration = 0f;
        uprootTargetCellIndex = -1;
        uprootTargetSpeciesId = "";
        uprootTargetSpecies = null;
        uprootTargetPoint = default;
    }

    // Player-facing planting is only a species choice over Forestry's generic
    // biological action. The ecology remains authoritative for cohort creation,
    // shared capacity, growth, mortality, promotion and player-readable feedback.
    private void PlantSpeciesAt(string speciesId, Vector3 groundPoint)
    {
        if (Object.FindFirstObjectByType<ScenarioOneManager>() != null)
        {
            lastHarvestMessage = "Planting is managed through [Tab] Work Plan.";
            messageTimer = 3.5f;
            return;
        }
        ForestEcologyController ecology = Object.FindFirstObjectByType<ForestEcologyController>();
        if (ecology == null)
        {
            lastHarvestMessage = "No ecology to plant into.";
            messageTimer = 2.5f;
            return;
        }
        TreeSpeciesDefinition targetSpecies = ResolvePlantingSpecies(speciesId);
        PlantingResult result = ecology.TryPlantJuvenile(targetSpecies, groundPoint);
        lastHarvestMessage = result.Message;
        messageTimer = 3.5f;
    }

    public int InspectionSerial { get; private set; }

    private void InspectTree(ForestTree tree)
    {
        InspectionSerial++;
        inspectedTree = tree;
        inspectedTreeName = tree.gameObject.name;
        inspectedTreeHeight = tree.Height;
        inspectedTreeDiameter = tree.Diameter;
        inspectedTreeEcology = Object.FindFirstObjectByType<ForestEcologyController>();
        inspectedTreeMarking = Object.FindFirstObjectByType<ForestTreeMarkingManager>();
        isInspecting = true;
    }

    private void TryHarvestInteraction(ForestTree tree)
    {
        if (Object.FindFirstObjectByType<ScenarioOneManager>() != null)
        {
            lastHarvestMessage = "Mark with [X], then fell through [Tab] Work Plan.";
            messageTimer = 3.5f;
            return;
        }
        ChopTree(tree);
    }

    // Kept as the existing direct interaction entry point for non-scenario
    // modes and Forestry verification; Scenario One input uses work orders.
    private void ChopTree(ForestTree tree)
    {
        if (tree == null || !tree.CanChop) return;

        // Enforce axe swing cooldown for deliberate, physical rhythm
        if (Time.time < lastChopTime + EffectiveSwingCooldown) return;
        lastChopTime = Time.time;

        // Camera impact recoil
        chopImpactTimer = 0.12f;

        // The felling stroke needs room for the whole yield; partial collection
        // is not allowed, and the tree keeps its existing chop progress.
        int nextChops = tree.ChopProgress + 1;
        int units = TimberUnits(tree);
        if (nextChops >= tree.ChopsRequired && !CanCarryWood(units))
        {
            lastHarvestMessage = $"Need {units} free wood capacity. Free space: {FreeWoodCapacity}.";
            messageTimer = 3.5f;
            return;
        }

        int currentChops = tree.AddChop();

        if (currentChops < tree.ChopsRequired)
        {
            lastHarvestMessage = $"Axe Chop! ({currentChops}/{tree.ChopsRequired})";
            messageTimer = 1.2f;
        }
        else
        {
            tree.Fell();
            TryAddWood(units);

            lastHarvestMessage = $"Timber! +{units} Wood collected from {tree.gameObject.name}";
            messageTimer = 3.5f;

            isInspecting = false;
        }
    }

    // ----- Read-only presentation access (Scenario One UI Toolkit HUD) -----
    public ForestTree InspectedTree => isInspecting ? inspectedTree : null;
    public ForestTree AimedTree => isLookingAtTree ? aimedTree : null;
    public bool IsAimingGround => isAimingGround;
    public bool IsPlantingMode => isPlantingMode;
    public string TransientMessage => messageTimer > 0f ? lastHarvestMessage : "";

    // The contextual action line for whatever the player is aiming at, or ""
    // when nothing actionable is aimed at. Shared by both HUD implementations.
    public string InteractionPromptText()
    {
        if (isInspecting)
            return "";
        if (aimedWindthrow != null)
        {
            var manager = Object.FindFirstObjectByType<ScenarioOneManager>();
            if (manager == null) return "";
            string id = aimedWindthrow.TreeId;
            if (!manager.CanSalvage(id)) return "Windthrow deadwood · no eligible stem to salvage";
            return manager.OpenSalvageOrder(id) != null
                ? "Windthrow " + id + " · [X] Cancel salvage plan | [Tab] Review quote"
                : "Windthrow " + id + " · [X] Plan optional salvage | [Tab] Review quote\nUnselected stems remain deadwood";
        }
        if (RackTool.AnyActive)
            return "";
        if (isLookingAtTree && aimedTree != null)
        {
            if (!aimedTree.CanChop)
                return $"[E] Inspect {aimedTree.StageLabel}";
            int chops = aimedTree.ChopProgress;
            ScenarioOneManager promptScenario = Object.FindFirstObjectByType<ScenarioOneManager>();
            return promptScenario != null
                ? promptScenario.RackFirstStageActive
                    ? promptScenario.RackPlanningV2Active
                        ? "[E] Inspect  |  [M] Stand Map · Plan Racks  |  [Tab] Plan"
                        : "[E] Inspect  |  [B] Create rack  |  [Tab] Plan"
                    : "[E] Inspect  |  [X] Fell  |  [C] Crop Tree  |  [Tab] Plan"
                : chops > 0
                    ? $"[E] Inspect  |  [F] Chop ({chops}/{aimedTree.ChopsRequired})"
                    : "[E] Inspect  |  [F] Chop Tree";
        }
        if (!isAimingGround)
            return "";
        string plantingPrompt = Object.FindFirstObjectByType<ScenarioOneManager>() != null
            ? isPlantingMode
                ? $"[Click] Mark {PlantingSpeciesDisplayName(selectedPlantingSpeciesIndex)} planting site"
                : "[G] Planting mode  |  [Tab] Buy saplings"
            : isPlantingMode
                ? $"[G] Plant {PlantingSpeciesDisplayName(selectedPlantingSpeciesIndex)}"
                : "[G] Open planting";
        if (Object.FindFirstObjectByType<ScenarioOneManager>() != null)
        {
            string preview = clearancePreview != null && clearancePreview.Visible ? clearancePreview.Label : "";
            return preview + (isPlantingMode ? "\n" + plantingPrompt
                : "\n[U] Plan area clearance · [Esc] Cancel preview\n" + plantingPrompt);
        }
        if (isPlantingMode || !TryGetSelectedRegeneration(out RegenerationCohortInfo selected))
            return plantingPrompt;
        string selection = aimedRegeneration.Cohorts.Count > 1
            ? $"Selected: {selected.DisplayName}  |  [R] Cycle species\n"
            : "";
        if (Object.FindFirstObjectByType<ScenarioOneManager>() != null)
            return selection + $"[U] Mark {selected.DisplayName} removal in this cell\n" + plantingPrompt;
        string progress = isUprooting && uprootDuration > 0f
            ? $"  {Mathf.Clamp01(uprootProgress / uprootDuration):P0}"
            : "";
        return selection + $"[Hold U] Pull up {selected.DisplayName} seedlings{progress}\n" + plantingPrompt;
    }

    public string PlantingHotbarText()
    {
        if (!isPlantingMode)
            return "";
        string options = "";
        ScenarioOneManager scenario = Object.FindFirstObjectByType<ScenarioOneManager>();
        string[] optionsIds = ActivePlantingIds();
        for (int i = 0; optionsIds != null && i < optionsIds.Length; i++)
        {
            if (i > 0)
                options += "   ";
            string slot = i < 2 ? $"[{i + 1}] " : "";
            string selected = i == selectedPlantingSpeciesIndex ? "▶ " : "";
            string stockInfo = "";
            if (scenario != null)
            {
                int stock = scenario.GetStockQuantity(optionsIds[i]);
                int reserved = scenario.GetReservedStockQuantity(optionsIds[i]);
                stockInfo = $" ({stock - reserved} ready)";
            }
            options += selected + slot + PlantingSpeciesDisplayName(i) + stockInfo;
        }
        string selectedName = PlantingSpeciesDisplayName(selectedPlantingSpeciesIndex);
        return $"PLANTING — Selected: {selectedName}\n{options}   |   [R] Next   [{(scenario != null ? "Click" : "G")}] Plant   [Esc] Exit";
    }

    private void OnGUI()
    {
        if (RackSession.Requested) return;
        // Scenario One draws its walking HUD, prompts and inspection with UI
        // Toolkit (ScenarioOneUiRoot); this IMGUI serves the other modes.
        if (Object.FindFirstObjectByType<ScenarioOneManager>() != null)
            return;
        float centerX = Screen.width * 0.5f;
        float centerY = Screen.height * 0.5f;

        // Scale the counter with the game resolution so a downscaled Game view stays readable.
        Matrix4x4 previousMatrix = GUI.matrix;
        float hudScale = Mathf.Max(1f, Mathf.Min(Screen.width / 1280f, Screen.height / 720f));
        GUI.matrix = previousMatrix * Matrix4x4.Scale(new Vector3(hudScale, hudScale, 1f));
        // Top-left wood inventory HUD
        float hudWidth = 380f;
        float hudHeight = 92f;
        Rect hudRect = new Rect(16f, 16f, hudWidth, hudHeight);
        // Keep inventory visible even when Escape or loss of focus releases the mouse.
        Color previousColor = GUI.color;
        GUI.color = new Color(0.06f, 0.09f, 0.05f, 0.95f);
        GUI.DrawTexture(hudRect, Texture2D.whiteTexture);
        GUI.color = Color.white;
        if (hudLabelStyle == null)
            hudLabelStyle = new GUIStyle(GUI.skin.label);
        // Re-applied every frame so a stale cached style can never render the counter dark or small.
        hudLabelStyle.fontSize = 22;
        hudLabelStyle.fontStyle = FontStyle.Normal;
        hudLabelStyle.alignment = TextAnchor.MiddleLeft;
        hudLabelStyle.normal.textColor = new Color(0.78f, 0.86f, 0.72f);
        GUI.Label(new Rect(hudRect.x + 28f, hudRect.y + 10f, hudWidth - 40f, 26f), "Carried Wood", hudLabelStyle);

        bool atCapacity = carriedWood >= MaxCarriedWood;
        if (hudValueStyle == null)
            hudValueStyle = new GUIStyle(GUI.skin.label);
        hudValueStyle.fontSize = 40;
        hudValueStyle.fontStyle = FontStyle.Bold;
        hudValueStyle.alignment = TextAnchor.MiddleLeft;
        hudValueStyle.normal.textColor = atCapacity ? new Color(1f, 0.62f, 0.4f) : Color.white;
        GUI.Label(new Rect(hudRect.x + 28f, hudRect.y + 34f, hudWidth - 40f, 52f), $"{carriedWood} / {MaxCarriedWood}", hudValueStyle);
        GUI.color = previousColor;
        GUI.matrix = previousMatrix;

        // Floating harvest notification, kept clear of the enlarged HUD
        if (messageTimer > 0f)
        {
            float noteScale = ForestHud.Scale;
            if (notificationStyle == null)
            {
                notificationStyle = new GUIStyle(GUI.skin.label)
                {
                    fontStyle = FontStyle.Bold,
                    alignment = TextAnchor.MiddleCenter
                };
                notificationStyle.normal.textColor = new Color(1f, 0.95f, 0.55f);
            }
            notificationStyle.fontSize = Mathf.RoundToInt(36f * noteScale);
            notificationStyle.wordWrap = true;

            float noteWidth = Mathf.Min(920f * noteScale, Screen.width - 32f);
            float notePadding = 16f * noteScale;
            float noteTextWidth = Mathf.Max(1f, noteWidth - 2f * notePadding);
            float noteHeight = Mathf.Max(92f * noteScale,
                notificationStyle.CalcHeight(new GUIContent(lastHarvestMessage), noteTextWidth) + 2f * notePadding);
            float noteY = 16f + hudHeight * hudScale + 8f;
            Rect noteRect = new Rect(centerX - noteWidth * 0.5f, noteY, noteWidth, noteHeight);
            ForestHud.Panel(noteRect);
            GUI.Label(new Rect(noteRect.x + notePadding, noteRect.y + notePadding,
                noteTextWidth, noteRect.height - 2f * notePadding), lastHarvestMessage, notificationStyle);
        }

        if (Cursor.lockState != CursorLockMode.Locked) return;

        // Small center reticle to help aiming
        GUI.Box(new Rect(centerX - 2f, centerY - 2f, 4f, 4f), GUIContent.none);

        if (isInspecting)
        {
            DrawInspectionCard(centerX, centerY);
        }
        else if (isLookingAtTree)
        {
            int size = Mathf.RoundToInt((promptFontSize >= 18 ? promptFontSize : 36) * ForestHud.Scale);
            if (promptStyle == null || promptStyle.fontSize != size)
            {
                promptStyle = new GUIStyle(GUI.skin.label)
                {
                    alignment = TextAnchor.MiddleCenter,
                    fontSize = size,
                    fontStyle = FontStyle.Bold,
                    wordWrap = false
                };
                promptStyle.normal.textColor = Color.white;
            }
            promptStyle.wordWrap = false;

            string promptText = InteractionPromptText();

            float width = Mathf.Max(440f, promptText.Length * size * 0.52f + 48f);
            float height = Mathf.Max(64f, size * 2.0f);
            Rect promptRect = new Rect(centerX - width * 0.5f, centerY + 40f, width, height);
            ForestHud.Panel(promptRect);
            GUI.Label(promptRect, promptText, promptStyle);
        }
        else if (isAimingGround)
        {
            int size = Mathf.RoundToInt((promptFontSize >= 18 ? promptFontSize : 36) * ForestHud.Scale);
            if (promptStyle == null || promptStyle.fontSize != size)
            {
                promptStyle = new GUIStyle(GUI.skin.label)
                {
                    alignment = TextAnchor.MiddleCenter,
                    fontSize = size,
                    fontStyle = FontStyle.Bold,
                    wordWrap = false
                };
                promptStyle.normal.textColor = Color.white;
            }

            string promptText = InteractionPromptText();
            // Measure actual rendered glyphs rather than estimating from the
            // character count; longer species names otherwise clip both ends.
            float widestLine = 0f;
            promptStyle.wordWrap = false;
            foreach (string line in promptText.Split('\n'))
                widestLine = Mathf.Max(widestLine, promptStyle.CalcSize(new GUIContent(line)).x);
            promptStyle.wordWrap = true;
            float padding = 16f * ForestHud.Scale;
            float screenWidth = Mathf.Max(1f, Screen.width - 32f);
            float width = Mathf.Min(screenWidth, Mathf.Max(520f * ForestHud.Scale, widestLine + 2f * padding));
            float contentWidth = Mathf.Max(1f, width - 2f * padding);
            float height = Mathf.Max(64f * ForestHud.Scale,
                promptStyle.CalcHeight(new GUIContent(promptText), contentWidth) + 2f * padding);
            Rect promptRect = new Rect(centerX - width * 0.5f, centerY + 40f, width, height);
            ForestHud.Panel(promptRect);
            GUI.Label(new Rect(promptRect.x + padding, promptRect.y + padding,
                contentWidth, promptRect.height - 2f * padding), promptText, promptStyle);
        }

        if (isPlantingMode)
            DrawPlantingHotbar(centerX);
    }

    private void DrawPlantingHotbar(float centerX)
    {
        float scale = ForestHud.Scale;
        if (plantingHotbarStyle == null)
        {
            plantingHotbarStyle = new GUIStyle(GUI.skin.label)
            {
                alignment = TextAnchor.MiddleCenter,
                fontStyle = FontStyle.Bold,
                wordWrap = true
            };
        }
        plantingHotbarStyle.fontSize = Mathf.RoundToInt(20f * scale);
        plantingHotbarStyle.wordWrap = true;
        plantingHotbarStyle.normal.textColor = Color.white;

        string text = PlantingHotbarText();
        float width = Mathf.Min(Screen.width - 32f, 940f * scale);
        float padding = 12f * scale;
        float contentWidth = Mathf.Max(1f, width - 2f * padding);
        float height = Mathf.Max(82f * scale,
            plantingHotbarStyle.CalcHeight(new GUIContent(text), contentWidth) + 2f * padding);
        Rect rect = new Rect(centerX - width * 0.5f, Screen.height - height - 20f * scale, width, height);
        ForestHud.Panel(rect);
        GUI.Label(new Rect(rect.x + padding, rect.y + padding,
            contentWidth, rect.height - 2f * padding), text, plantingHotbarStyle);
    }

    private void DrawInspectionCard(float centerX, float centerY)
    {
        if (cardTitleStyle == null)
        {
            cardTitleStyle = new GUIStyle(GUI.skin.label)
            {
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleLeft
            };
            cardTitleStyle.normal.textColor = new Color(0.95f, 0.85f, 0.45f);

            cardBodyStyle = new GUIStyle(GUI.skin.label)
            {
                wordWrap = true,
                alignment = TextAnchor.UpperLeft
            };
            cardBodyStyle.normal.textColor = Color.white;

            cardFooterStyle = new GUIStyle(GUI.skin.label)
            {
                fontStyle = FontStyle.Italic,
                alignment = TextAnchor.MiddleCenter
            };
            cardFooterStyle.normal.textColor = new Color(0.75f, 0.85f, 0.95f);
        }

        float cardScale = ForestHud.Scale;
        // Re-applied every frame so a stale cached style can never render the card small.
        cardTitleStyle.fontSize = Mathf.RoundToInt(22f * cardScale);
        cardBodyStyle.fontSize = Mathf.RoundToInt(17f * cardScale);
        cardFooterStyle.fontSize = Mathf.RoundToInt(15f * cardScale);
        float cardWidth = 580f * cardScale;
        float cardHeight = 500f * cardScale;
        Rect cardRect = new Rect(centerX - cardWidth * 0.5f, centerY - cardHeight * 0.5f, cardWidth, cardHeight);
        ForestHud.Panel(cardRect);

        GUILayout.BeginArea(new Rect(cardRect.x + 20f, cardRect.y + 16f, cardWidth - 40f, cardHeight - 32f));
        GUILayout.Label($"🌲 Tree Inspection — {inspectedTreeName}", cardTitleStyle);
        GUILayout.Space(10);
        string speciesName = inspectedTree != null && inspectedTree.Species != null
            ? inspectedTree.Species.FullName
            : "Unknown species";
        bool markedForHarvest = inspectedTree != null && inspectedTree.IsMarkedForFell;
        GUILayout.Label($"• Species: {speciesName}", cardBodyStyle);
        if (inspectedTree != null)
        {
            GUILayout.Label($"• Origin: {RegenerationDiagnostics.TreeOriginLabel(inspectedTree.TreeId)}", cardBodyStyle);
            string shelter = RegenerationDiagnostics.ShelterLabel(inspectedTreeEcology, inspectedTree.transform.position);
            if (!string.IsNullOrEmpty(shelter))
                GUILayout.Label($"• Protection: {shelter}", cardBodyStyle);
        }
        GUILayout.Label($"• Status: {(inspectedTree.IsStump ? "Harvested stump" : "Living tree")}{(markedForHarvest ? " — MARKED for felling" : inspectedTree.IsCropTree ? " — BLUE Crop Tree" : "")}", cardBodyStyle);
        GUILayout.Label($"• Age: {inspectedTree.AgeYears} years", cardBodyStyle);
        if (!inspectedTree.IsStump)
            GUILayout.Label($"• Size: {inspectedTree.SizeClassLabel}", cardBodyStyle);
        GUILayout.Label($"• Recorded suppression: {inspectedTree.EquivalentSuppressedYears:F2} equivalent years", cardBodyStyle);
        GUILayout.Label($"• Estimated Height: {inspectedTree.Height:F1} m", cardBodyStyle);
        GUILayout.Label($"• Trunk Diameter: {inspectedTree.Diameter:F1} cm", cardBodyStyle);
        GUILayout.Label($"• Stem Volume: {inspectedTree.BiologicalStemVolumeM3:F2} m³", cardBodyStyle);

        if (inspectedTreeEcology != null && !inspectedTree.IsStump)
        {
            GUILayout.Label($"• Local crowding: {inspectedTreeEcology.GetCompetitionLabel(inspectedTree)} (CI {inspectedTreeEcology.GetCompetitionIndex(inspectedTree):0.0})", cardBodyStyle);
            GUILayout.Label($"• Current suppression: {inspectedTreeEcology.GetCurrentSuppression(inspectedTree):P0} of potential DBH growth", cardBodyStyle);
            float recentGrowth = inspectedTreeEcology.GetAnnualDbhGrowth(inspectedTree);
            if (recentGrowth > 0.0001f)
                GUILayout.Label($"• Recent DBH growth: {recentGrowth:F2} cm/year", cardBodyStyle);
            GUILayout.Label($"• Wind vulnerability: {inspectedTreeEcology.GetStormExposureLabel(inspectedTree)}", cardBodyStyle);
        }

        if (inspectedTree.IsStump)
        {
            GUILayout.Label("• CCF note: canopy gap created; future regeneration will grow from new individuals.", cardBodyStyle);
        }
        else
        {
            if (inspectedTree.Species != null)
            {
                float maturity = inspectedTree.Species.Maturity(inspectedTree.AgeYears);
                string reproduction = maturity <= 0.05f
                    ? "not yet seed-bearing"
                    : (maturity < 0.95f ? "maturing — some seed" : "seed-bearing");
                GUILayout.Label($"• Reproduction: {reproduction}", cardBodyStyle);
            }

            string ccfNote = "• CCF: consider crown cover, neighbours and wind exposure before thinning.";
            GUILayout.Label(ccfNote, cardBodyStyle);

            if (inspectedTree.ChopProgress > 0)
            {
                GUILayout.Label($"• Chopping Progress: {inspectedTree.ChopProgress} / {inspectedTree.ChopsRequired} chops", cardBodyStyle);
            }

            if (Object.FindFirstObjectByType<ScenarioOneManager>() == null)
                GUILayout.Label($"• Potential Wood Yield: {TimberUnits(inspectedTree)} Wood", cardBodyStyle);
        }

        GUILayout.FlexibleSpace();
        GUILayout.Label(inspectedTree.CanChop
            ? Object.FindFirstObjectByType<ScenarioOneManager>() != null
                 ? "[X] Fell  |  [C] Crop Tree  |  [Tab] Work Plan  |  [E] Close"
                : "Press [F] to Chop   |   Press [E] to Close"
            : "Press [E], [Left Click], or step away to close", cardFooterStyle);
        GUILayout.EndArea();
    }
}
