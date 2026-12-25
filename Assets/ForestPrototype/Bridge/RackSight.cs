using UnityEngine;

// What one camera can see, for things the rack walk draws in instanced batches. Unity can only leave
// out a whole batch, so the walk checks each plant itself. Both answers lean towards "yes": a plant
// that is wrongly drawn costs a little time, one that is wrongly left out would be a visible fault.
internal readonly struct RackSight
{
    // Soft shadow edges and the shadow map's own steps reach a little past the plant.
    const float Blur = .5f;
    // The ground a shadow can still fall on is never lower than this below the lowest part of its plant, on flat
    // ground. On a hill it can be lower by as much as the whole hill.
    internal const float Drop = 3;
    static readonly Plane[] planes = new Plane[6];

    readonly Vector4 left, right, down, up, near;   // Facing inwards. Nothing drawn here reaches the far plane.
    readonly Vector3 sun;
    readonly bool lit;
    readonly float drop;

    public RackSight(Camera eye, Light light, float drop = Drop) : this(eye.projectionMatrix * eye.worldToCameraMatrix,
        light != null && light.type == LightType.Directional ? light.transform.forward : Vector3.zero, drop) { }

    // sun: the way its light travels. Without one every shadow counts as seen.
    public RackSight(Matrix4x4 view, Vector3 sun, float drop = Drop)
    {
        this.drop = drop;
        GeometryUtility.CalculateFrustumPlanes(view, planes);
        (left, right, down, up, near) = (Flat(planes[0]), Flat(planes[1]), Flat(planes[2]), Flat(planes[3]), Flat(planes[4]));
        this.sun = sun;
        lit = sun.y < -.05f;
    }

    static Vector4 Flat(Plane plane) => new(plane.normal.x, plane.normal.y, plane.normal.z, plane.distance);
    static float Over(in Vector4 plane, in Vector3 p) => plane.x * p.x + plane.y * p.y + plane.z * p.z + plane.w;

    public bool Sees(in Vector3 centre, float radius) =>
        Over(left, centre) > -radius && Over(right, centre) > -radius && Over(down, centre) > -radius &&
        Over(up, centre) > -radius && Over(near, centre) > -radius;

    // Whether anything the plant shades can be in view: the plant itself, or whatever stands or lies
    // between it and the ground along the light.
    public bool SeesShadow(in Vector3 centre, float radius)
    {
        if (!lit) return true;
        Vector3 end = centre + sun * ((2 * radius + drop) / -sun.y);
        radius += Blur;
        return Crosses(left, centre, end, radius) && Crosses(right, centre, end, radius) && Crosses(down, centre, end, radius) &&
            Crosses(up, centre, end, radius) && Crosses(near, centre, end, radius);
    }

    static bool Crosses(in Vector4 plane, in Vector3 a, in Vector3 b, float radius) => Over(plane, a) > -radius || Over(plane, b) > -radius;
}
