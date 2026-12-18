using UnityEngine;

// Display only. Where the visible trunk of an oak or beech variant stands,
// measured from its bark when the model was imported. Swept and forked stems
// leave the soil pivot's axis, so the aiming collider follows the bark.
public sealed class RackBroadleafStem : MonoBehaviour
{
    // Centre of the main trunk's cross-section (model X and Z) by model height in metres.
    public AnimationCurve centreX, centreZ;

    // The trunk centre at a height above the soil, in the parent's space, after
    // WoodlandSpruce.Fit has set this model's scale and the shader's stem fit.
    public Vector3 Centre(float height, float fit)
    {
        Vector3 scale = transform.localScale;
        float model = height / scale.y;
        var centre = new Vector2(centreX.Evaluate(model), centreZ.Evaluate(model));
        // The same radial blend as Spruce.shader FitStem.
        centre *= Mathf.SmoothStep(fit, 1, (centre.magnitude - .35f) / .8f);
        return transform.localPosition +
               transform.localRotation * new Vector3(centre.x * scale.x, height, centre.y * scale.z);
    }
}
