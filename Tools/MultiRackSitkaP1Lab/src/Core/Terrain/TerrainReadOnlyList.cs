using System.Collections;

namespace SitkaP1.Core.Terrain;

/// <summary>
/// The only collection type the terrain module publishes: a fixed, read-only sequence whose storage nobody outside the
/// module can reach.
/// <para>
/// Why not <c>ReadOnlyCollection&lt;T&gt;</c> or a plain array: <c>ReadOnlyCollection</c> implements the non-generic
/// <see cref="ICollection"/>, and its <c>SyncRoot</c> hands back the wrapped array or list, which a caller can then
/// write to. This type implements only <see cref="IReadOnlyList{T}"/>, so it cannot be cast to an array,
/// <see cref="IList{T}"/>, <see cref="ICollection{T}"/>, <see cref="IList"/> or <see cref="ICollection"/>, and it has
/// no member that returns its storage. <see cref="ToArray"/> returns a fresh copy.
/// </para>
/// </summary>
public sealed class TerrainReadOnlyList<T> : IReadOnlyList<T>
{
    private readonly T[] items;

    /// <summary>Takes ownership of <paramref name="ownedItems"/>: the caller must never keep or change that array.</summary>
    internal TerrainReadOnlyList(T[] ownedItems)
    {
        items = ownedItems;
    }

    /// <summary>A shared empty list.</summary>
    public static TerrainReadOnlyList<T> Empty { get; } = new(Array.Empty<T>());

    public int Count => items.Length;

    public T this[int index] => items[index];

    /// <summary>A new array holding the same items; changing it has no effect on this list.</summary>
    public T[] ToArray() => (T[])items.Clone();

    public IEnumerator<T> GetEnumerator()
    {
        // An iterator rather than items.GetEnumerator(), so no enumerator object can expose the array either.
        for (int i = 0; i < items.Length; i++) yield return items[i];
    }

    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}
