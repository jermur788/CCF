#ifndef CCF_WOODLAND_MOSS
#define CCF_WOODLAND_MOSS

// Only the rack walk binds this surface. Red is the actual ground height,
// alpha the engine-driven brightness. Keep the paint and upper canopy clear.
TEXTURE2D(_RackFloorLight);
SAMPLER(sampler_RackFloorLight);
float4 _RackFloorMapping;

half RackFloorLight(float3 positionWS)
{
    half gain = 1;
    float2 uv = positionWS.xz * _RackFloorMapping.xy + _RackFloorMapping.zw;
    UNITY_BRANCH if (_RackFloorMapping.x > 0 && all(uv >= 0) && all(uv <= 1))
    {
        float4 ground = SAMPLE_TEXTURE2D_LOD(_RackFloorLight, sampler_RackFloorLight, uv, 0);
        gain = lerp(ground.a, 1, smoothstep(.55, 1.65, positionWS.y - ground.r));
    }
    return gain;
}

// Moss002 in metres. Use the same grain, olive tint and matte finish on
// the soil, on the little hummocks and all the way up the root flare.
float2 MossUV(float2 metres)
{
    return metres * 1.15;
}

void WoodlandMoss(half3 sampleColour, half cover, inout SurfaceData surface)
{
    half value = Luminance(sampleColour);
    half3 olive = lerp(sampleColour, value.xxx, .28h) * half3(1.07h, .84h, .83h);
    surface.albedo = lerp(surface.albedo, olive, cover);
    surface.smoothness = lerp(surface.smoothness, .075h, cover);
    surface.metallic = 0;
}

// The depth buffer sees the narrow hollows between the fitted roots and
// the ground as nearly closed. Return only the missing diffuse sky light
// below this threshold. Keep sun shadows and the floor's own contact tint.
void MossContact(half amount, InputData lighting, inout SurfaceData surface)
{
    #if defined(_SCREEN_SPACE_OCCLUSION)
        UNITY_BRANCH if (amount > 0)
        {
            half sky = GetScreenSpaceAmbientOcclusion(lighting.normalizedScreenSpaceUV).indirectAmbientOcclusion;
            half lost = max(0, .72h - sky) * amount;
            surface.emission += surface.albedo * lighting.bakedGI * lost * .96h;
        }
    #endif
}
#endif
