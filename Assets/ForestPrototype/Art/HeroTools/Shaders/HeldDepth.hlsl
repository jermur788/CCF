#ifndef CCF_HELD_DEPTH_INCLUDED
#define CCF_HELD_DEPTH_INCLUDED

// Squeeze a held object into the nearest 2% of the depth range.
float4 NearestDepth(float4 positionCS)
{
    #if UNITY_REVERSED_Z
        positionCS.z = positionCS.z * 0.02 + positionCS.w * 0.98;
    #else
        positionCS.z = positionCS.z * 0.02 - positionCS.w * 0.98;
    #endif
    return positionCS;
}

#endif
