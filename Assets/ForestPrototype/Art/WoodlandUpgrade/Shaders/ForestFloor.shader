Shader "CCF/Woodland/Forest Floor"
{
    Properties
    {
        [MainTexture] _BaseMap("Litter or scatter atlas", 2D) = "white" {}
        [MainColor] _BaseColor("Tint", Color) = (1,1,1,1)
        [Normal] _BumpMap("Normal", 2D) = "bump" {}
        _BumpScale("Relief", Range(0,2)) = 1
        _Roughness("Roughness", 2D) = "white" {}
        _Smoothness("Smoothness multiplier", Range(0,1)) = 1
        _Moss("Moss colour", 2D) = "white" {}
        [Normal] _MossNormal("Moss detail", 2D) = "bump" {}
        _RootMask("Rack root aprons", 2D) = "black" {}
        _Cushion("Solid moss cushion", Float) = 0
        _Soil("Exposed track soil", 2D) = "white" {}
        _Relief("Hummocks and hollows", 2D) = "gray" {}
        [Toggle(_ALPHATEST_ON)] _AlphaClip("Scatter atlas", Float) = 0
        _Cutoff("Alpha threshold", Range(0,1)) = 0.5
        [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "UniversalMaterialType"="Lit" }
        Cull [_Cull]
        ZWrite On
        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex FloorVertex
            #pragma fragment FloorFragment
            #pragma multi_compile_instancing
            #pragma shader_feature_local _ALPHATEST_ON
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #define _NORMALMAP 1
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitForwardPass.hlsl"
            #include "WoodlandMoss.hlsl"
            TEXTURE2D(_RootMask);
            SAMPLER(sampler_RootMask);
            float4 _RootMask_ST;
            float _Cushion;
            TEXTURE2D(_Moss);
            TEXTURE2D(_MossNormal);
            TEXTURE2D(_Soil);
            TEXTURE2D(_Relief);
            SAMPLER(sampler_Relief);
            TEXTURE2D(_Roughness);

            // World-space sampling keeps the fine moss pattern continuous
            // across the low-poly cushion, its edge and the surrounding litter.
            void Moss(float2 p, half amount, half root, inout SurfaceData surface)
            {
                half3 moss = SAMPLE_TEXTURE2D(_Moss, sampler_BaseMap, p).rgb;
                half3 mossNormal = SampleNormal(p, TEXTURE2D_ARGS(_MossNormal, sampler_BumpMap), .85h);
                half3 fresh = moss;
                half brightness = Luminance(moss);
                moss = lerp(moss, brightness.xxx, .28h) * half3(1.07h, .84h, .83h);
                half coverage = smoothstep(.16h, .97h, amount + (brightness - .09h) * 2.9h);
                surface.albedo = lerp(surface.albedo, moss, coverage);
                WoodlandMoss(fresh, root, surface);
                surface.normalTS = normalize(lerp(surface.normalTS, mossNormal, max(root, coverage)));
            }

            // The grid carries signed track distance in metres. Blend two
            // differently oriented samplings of the four-metre needle bake.
            void Litter(float2 p, float elevation, float2 mask, bool rack, half root, out SurfaceData surface)
            {
                half macro = SAMPLE_TEXTURE2D(_Relief, sampler_Relief, p / 20).r;
                half detail = SAMPLE_TEXTURE2D(_Relief, sampler_Relief, p / 7.7).r;
                float2 shift = (float2(macro, detail) - .46) * .10;
                float2 a = p * .25 + shift;
                float2 b = float2(-p.y, p.x) * .323 - shift;
                half blend = smoothstep(.35h, .58h, macro * .65h + detail * .35h);
                if (rack)
                {
                    // Larger fragments of bark read through the finer needles.
                    // Offset the two bakes independently to avoid a regular seam.
                    shift *= .48;
                    a = p * .197 + shift;
                    b = float2(-p.y, p.x) * .277 - shift + .17;
                    blend = smoothstep(.40h, .53h, macro * .47h + detail * .53h);
                }
                half3 first = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, a).rgb;
                half3 second = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, b).rgb;
                half3 needles = lerp(first, second, blend);
                half3 soil = SAMPLE_TEXTURE2D(_Soil, sampler_BaseMap, p * .38 + shift).rgb;
                half edge = (macro - .46h) * 1.15h + (detail - .46h) * .73h + (first.r - second.r) * 1.7h;
                half worn = 1 - smoothstep(-.64h, .38h, mask.x + edge);
                half3 damp = lerp(half3(.52,.56,.58), half3(1.05,1,.93), smoothstep(.1h,.69h,macro));
                half3 normalA = SampleNormal(a, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale);
                half3 normalB = SampleNormal(b, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale);
                normalB.xy = half2(normalB.y, -normalB.x);

                surface = (SurfaceData)0;
                surface.normalTS = normalize(lerp(normalA, normalB, blend));
                half compression = worn * .70h;
                surface.smoothness = (1 - SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, a).r) * _Smoothness;
                surface.occlusion = lerp(.75h,1.0h,saturate(macro * 1.6h));
                surface.alpha = 1;
                if (rack)
                {
                    half chips = (first.r - second.r) * 1.65h;
                    // Match the visible ridges and depressions. Break up the
                    // contour with the relief bake and individual bits of litter.
                    half low = 1 - smoothstep(-.048h, .115h, elevation + (detail - .46h) * .16h);
                    half dampness = saturate(low * .78h + (.65h - macro) * .81h);
                    half humus = smoothstep(.32h, .84h, dampness + chips - detail * .32h);
                    half3 darkEarth = soil * half3(.39h, .38h, .35h);
                    half3 dry = needles * half3(1.34h, 1.10h, .86h);
                    surface.albedo = lerp(dry, darkEarth, humus * .84h) * damp;

                    // Signed distance to the verge in metres. Let needles and
                    // small flecks of soil cross both sides of each impression.
                    half fringe = SAMPLE_TEXTURE2D(_Relief, sampler_Relief, p / 2.91).r;
                    half rut = 1 - smoothstep(.07h, .46h, abs(mask.x + .68h) + edge * .33h);
                    half pressure = saturate(.77h + fringe - detail + chips);
                    half pressed = worn * saturate(pressure + rut * .44h);
                    half3 brash = lerp(needles, soil * half3(1.28h, 1.12h, .98h), .34h + rut * .45h);
                    surface.albedo = lerp(surface.albedo, brash * (1 - .28h * rut), pressed);
                    compression = pressed * (.24h + .44h * rut);
                    surface.occlusion *= 1 - .21h * humus - .16h * rut;
                    half mat = mask.y * .74h + (fringe - .46h) * .74h + (detail - macro) * .8h;
                    half moss = max(mat, (dampness + fringe - 1.01h) * 1.42h);
                    mask.y = saturate(moss - pressed);
                }
                else
                    surface.albedo = lerp(needles * damp * _BaseColor.rgb, soil * half3(1.36,1.22,1.05), worn * .87h);
                surface.normalTS = normalize(lerp(surface.normalTS, half3(0,0,1), compression));
                if (mask.y > 0 || root > 0)
                {
                    // Show individual needles through the moss near the edge
                    // and let the existing hollows break up each outline.
                    half breakup = (detail - macro) * 1.06h + (first.r - second.r) * 2.4h;
                    half density = mask.y + breakup * saturate(mask.y * 3);
                    // Break up only the feathered margin. Full cover at the flare
                    // must survive both the litter noise and the rack pressure.
                    root = saturate(root + (breakup + (macro - .46h) * .5h) * (3 * root * (1 - root)));
                    Moss(MossUV(p), density, root, surface);
                }
            }

            Varyings FloorVertex(Attributes input, half4 colours : COLOR, out half4 cover : TEXCOORD9)
            {
                cover = colours;
                return LitPassVertex(input);
            }

            half4 FloorFragment(Varyings input, half4 cover : TEXCOORD9,
                FRONT_FACE_TYPE face : FRONT_FACE_SEMANTIC) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_SETUP_STEREO_EYE_INDEX_POST_VERTEX(input);
                SurfaceData surface;
                #if defined(_ALPHATEST_ON)
                    InitializeStandardLitSurfaceData(input.uv, surface);
                    surface.smoothness *= 1 - SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, input.uv).r;
                    // The lower right quadrant of the scatter atlas holds only moss.
                    if (input.uv.x > .5 && input.uv.y < .5)
                        Moss(MossUV(input.positionWS.xz), 1, _Cushion, surface);
                    input.normalWS *= IS_FRONT_VFACE(face, 1, -1);
                #else
                    UNITY_BRANCH if (_Cushion > .5)
                    {
                        surface = (SurfaceData)0;
                        surface.alpha = surface.occlusion = 1;
                        surface.normalTS = half3(0,0,1);
                        Moss(MossUV(input.positionWS.xz), 1, 1, surface);
                    }
                    else
                    {
                        // On a hill the rack floor sends its own bumps, plus 3, beside the track distance (WoodlandFloor).
                        float bump = input.uv.y > 1.5 ? input.uv.y - 3 : input.positionWS.y;
                        half root = input.uv.y > .5 ? SAMPLE_TEXTURE2D(_RootMask, sampler_RootMask, TRANSFORM_TEX(input.positionWS.xz, _RootMask)).r : 0;
                        Litter(input.positionWS.xz, bump, float2(input.uv.x, cover.x), input.uv.y > .5, root, surface);
                        surface.albedo *= 1 - lerp(.63h, .24h, root) * cover.y * cover.y;
                        surface.occlusion *= 1 - .2h * cover.y;
                        // The rack walk's reported light: blue holds the tone times how far it is known, and
                        // alpha how far. A floor without a report has zero in both and keeps its colours.
                        half tone = saturate(cover.b / max(cover.a, .004h));
                        surface.albedo *= lerp(half3(1,1,1), lerp(half3(.70h,.76h,.80h), half3(1.42h,1.32h,1.08h), tone), cover.a);
                    }
                #endif
                surface.smoothness = clamp(surface.smoothness, .04h, .15h);
                InputData lighting;
                InitializeInputData(input, surface.normalTS, lighting);
                InitializeBakedGIData(input, lighting);
                half4 result = UniversalFragmentPBR(lighting, surface);
                result.rgb = MixFog(result.rgb, lighting.fogCoord);
                return result;
            }
            ENDHLSL
        }
        UsePass "Universal Render Pipeline/Lit/ShadowCaster"
        UsePass "Universal Render Pipeline/Lit/DepthOnly"
        UsePass "Universal Render Pipeline/Lit/DepthNormals"
    }
}
