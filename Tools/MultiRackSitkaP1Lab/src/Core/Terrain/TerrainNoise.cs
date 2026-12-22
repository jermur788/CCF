namespace SitkaP1.Core.Terrain;

/// <summary>
/// Seeded, smooth "value noise" used by <see cref="TerrainGenerator"/>.
/// <para>
/// Why not the framework's <c>Random</c> class: its sequence is an implementation detail that has changed between .NET versions, and
/// it is order-dependent. Here every lattice value is a pure hash of (seed, salt, lattice x, lattice z) using the
/// SplitMix64 finaliser - the same mixing family the engine's <c>SimulationRandom.Seed</c> uses - so any point can be
/// evaluated on its own, in any order, with identical results.
/// </para>
/// <para>
/// Only IEEE-754 basic arithmetic (+, -, x, /) and <c>Math.Floor</c> are used, which are exactly rounded on every
/// .NET platform, so the noise itself is bit-reproducible across machines.
/// </para>
/// </summary>
internal static class TerrainNoise
{
    /// <summary>Uniform lattice value in [-1, 1) for one integer lattice point.</summary>
    public static double Lattice(ulong key, long ix, long iz)
    {
        ulong h = Mix(key ^ Mix(unchecked((ulong)ix * 0x9E3779B97F4A7C15UL) ^ Mix(unchecked((ulong)iz * 0xC2B2AE3D27D4EB4FUL))));
        // Top 53 bits give an exactly representable fraction in [0, 1).
        return (h >> 11) * (1.0 / 9007199254740992.0) * 2.0 - 1.0;
    }

    /// <summary>Smooth 2D value noise in roughly [-1, 1]; (u, v) are in lattice units.</summary>
    public static double Value2D(ulong key, double u, double v)
    {
        double fu = Math.Floor(u), fv = Math.Floor(v);
        long iu = (long)fu, iv = (long)fv;
        double su = Quintic(u - fu), sv = Quintic(v - fv);
        double a = Lattice(key, iu, iv), b = Lattice(key, iu + 1, iv);
        double c = Lattice(key, iu, iv + 1), d = Lattice(key, iu + 1, iv + 1);
        double south = a + (b - a) * su;
        double north = c + (d - c) * su;
        return south + (north - south) * sv;
    }

    /// <summary>Smooth 1D value noise in roughly [-1, 1]; u is in lattice units.</summary>
    public static double Value1D(ulong key, double u)
    {
        double fu = Math.Floor(u);
        long iu = (long)fu;
        double a = Lattice(key, iu, 0), b = Lattice(key, iu + 1, 0);
        return a + (b - a) * Quintic(u - fu);
    }

    /// <summary>
    /// Sum of <paramref name="octaves"/> noise layers, each half the wavelength and half the amplitude of the last,
    /// each with its own derived key so layers are independent.
    /// </summary>
    public static double Fractal2D(ulong key, double u, double v, int octaves)
    {
        double total = 0.0, amplitude = 1.0, frequency = 1.0;
        for (int o = 0; o < octaves; o++)
        {
            total += amplitude * Value2D(Mix(key + (ulong)o), u * frequency, v * frequency);
            amplitude *= 0.5;
            frequency *= 2.0;
        }
        return total;
    }

    public static double Fractal1D(ulong key, double u, int octaves)
    {
        double total = 0.0, amplitude = 1.0, frequency = 1.0;
        for (int o = 0; o < octaves; o++)
        {
            total += amplitude * Value1D(Mix(key + (ulong)o), u * frequency);
            amplitude *= 0.5;
            frequency *= 2.0;
        }
        return total;
    }

    /// <summary>Combines a caller seed and a per-preset salt into one noise key.</summary>
    public static ulong Key(int seed, ulong salt) => Mix(unchecked((ulong)(uint)seed * 0x9E3779B97F4A7C15UL) ^ salt);

    // 6t^5 - 15t^4 + 10t^3: zero first and second derivative at lattice points, so no visible creases.
    private static double Quintic(double t) => t * t * t * (t * (t * 6.0 - 15.0) + 10.0);

    private static ulong Mix(ulong z)
    {
        unchecked
        {
            z += 0x9E3779B97F4A7C15UL;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            return z ^ (z >> 31);
        }
    }
}
