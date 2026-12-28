#ifndef CCF_WOODLAND_MOSS
#define CCF_WOODLAND_MOSS

// Moss002 in metres. Use the same grain, olive tint and matte finish on
// the soil, on the little hummocks and all the way up the root flare.
float2 MossUV(float2 metres)
{
    return metres * 1.15;
}

void WoodlandMoss(half3 sampleColour, half cover, inout SurfaceData surface)
{
    half value = Luminance(sampleColour);
    half3 olive = lerp(sampleColour, value.xxx, .19h) * half3(1.05h, .93h, .88h);
    surface.albedo = lerp(surface.albedo, olive, cover);
    surface.smoothness = lerp(surface.smoothness, .075h, cover);
    surface.metallic = 0;
}
#endif
