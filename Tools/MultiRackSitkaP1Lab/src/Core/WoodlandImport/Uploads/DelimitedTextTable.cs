using System.Text;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>A parsed CSV/TSV table: one header row plus data rows that all have the header's field count.</summary>
internal sealed record DelimitedTextTable(
    char Delimiter,
    Dictionary<string, int> HeaderMap,
    IReadOnlyList<string[]> Rows,
    IReadOnlyList<int> RowLineNumbers);

/// <summary>
/// Small RFC 4180 reader for UTF-8 CSV/TSV uploads. The delimiter is a tab when the header line holds an unquoted tab,
/// otherwise a comma. Quoted fields may contain delimiters, doubled quotes and line breaks. CR, LF and CRLF all end a
/// row. Completely empty lines are skipped. Anything else that does not follow the rules is refused, never repaired.
/// </summary>
internal static class DelimitedTextParser
{
    // Survey exports may carry many extra attributes. Bound field allocations even for a line of empty cells.
    private const int MaxColumns = 512;

    public static bool TryParse(
        string text,
        int maxDataRows,
        List<ImportValidationIssue> issues,
        out DelimitedTextTable? table,
        bool headerOnly = false)
    {
        table = null;
        char delimiter = DetectDelimiter(text);

        var rows = new List<string[]>();
        var lineNumbers = new List<int>();
        Dictionary<string, int>? header = null;

        var field = new StringBuilder();
        var current = new List<string>();
        bool inQuotes = false;
        bool fieldWasQuoted = false;
        bool afterClosingQuote = false;
        int line = 1;
        int rowStartLine = 1;
        int i = 0;

        while (i <= text.Length)
        {
            bool atEnd = i == text.Length;
            char c = atEnd ? '\0' : text[i];

            if (inQuotes)
            {
                if (atEnd)
                {
                    issues.Add(Refusal($"A quoted field that starts on line {rowStartLine} is never closed."));
                    return false;
                }

                if (c == '"')
                {
                    if (i + 1 < text.Length && text[i + 1] == '"')
                    {
                        field.Append('"');
                        i += 2;
                        continue;
                    }

                    inQuotes = false;
                    afterClosingQuote = true;
                    i++;
                    continue;
                }

                if (c == '\n' || (c == '\r' && !(i + 1 < text.Length && text[i + 1] == '\n')))
                {
                    line++;
                }

                field.Append(c);
                i++;
                continue;
            }

            bool isRowEnd = atEnd || c == '\n' || c == '\r';
            if (c == delimiter && !atEnd)
            {
                // This separator starts another field, even if it is followed immediately by a newline.
                if (current.Count + 1 >= (header?.Count ?? MaxColumns))
                {
                    issues.Add(header is null
                        ? Refusal($"The header on line {rowStartLine} exceeds the limit of {MaxColumns} columns.")
                        : new ImportValidationIssue(UploadIssueCodes.RowFieldCountMismatch, IssueSeverity.Refusal,
                            $"Row on line {rowStartLine} has more than the header's {header.Count} fields."));
                    return false;
                }

                current.Add(field.ToString());
                field.Clear();
                fieldWasQuoted = false;
                afterClosingQuote = false;
                i++;
                continue;
            }

            if (isRowEnd)
            {
                bool emptyLine = current.Count == 0 && field.Length == 0 && !fieldWasQuoted;
                if (!emptyLine)
                {
                    current.Add(field.ToString());
                    if (header is null)
                    {
                        header = UploadFieldParsing.BuildHeaderMap(current, issues);
                        if (header is null) return false;
                        if (headerOnly) break;
                    }
                    else
                    {
                        if (current.Count != header.Count)
                        {
                            issues.Add(new ImportValidationIssue(
                                UploadIssueCodes.RowFieldCountMismatch,
                                IssueSeverity.Refusal,
                                $"Row on line {rowStartLine} has {current.Count} fields but the header has {header.Count}."));
                            return false;
                        }

                        if (rows.Count >= maxDataRows)
                        {
                            issues.Add(new ImportValidationIssue(
                                "CapTotalRecordsExceeded",
                                IssueSeverity.Refusal,
                                $"The file has more than {maxDataRows} data rows, which is the import cap."));
                            return false;
                        }

                        rows.Add(current.ToArray());
                        lineNumbers.Add(rowStartLine);
                    }
                }

                current.Clear();
                field.Clear();
                fieldWasQuoted = false;
                afterClosingQuote = false;

                if (atEnd)
                {
                    break;
                }

                if (c == '\r' && i + 1 < text.Length && text[i + 1] == '\n')
                {
                    i++;
                }

                i++;
                line++;
                rowStartLine = line;
                continue;
            }

            if (afterClosingQuote)
            {
                issues.Add(Refusal($"Line {line} has text after a closing quote; a quoted field must end at a delimiter or line end."));
                return false;
            }

            if (c == '"')
            {
                if (field.Length > 0)
                {
                    issues.Add(Refusal($"Line {line} has a quote inside an unquoted field; quote the whole field and double inner quotes."));
                    return false;
                }

                inQuotes = true;
                fieldWasQuoted = true;
                if (current.Count == 0)
                {
                    rowStartLine = line;
                }

                i++;
                continue;
            }

            field.Append(c);
            i++;
        }

        if (header is null)
        {
            issues.Add(Refusal("The file has no header row."));
            return false;
        }

        table = new DelimitedTextTable(delimiter, header, rows, lineNumbers);
        return true;
    }

    /// <summary>Tab when the first line holds an unquoted tab, otherwise comma.</summary>
    internal static char DetectDelimiter(string text)
    {
        bool inQuotes = false;
        for (int i = 0; i < text.Length; i++)
        {
            char c = text[i];
            if (c == '"')
            {
                inQuotes = !inQuotes;
            }
            else if (!inQuotes && (c == '\n' || c == '\r'))
            {
                break;
            }
            else if (!inQuotes && c == '\t')
            {
                return '\t';
            }
        }

        return ',';
    }

    private static ImportValidationIssue Refusal(string message) =>
        new(UploadIssueCodes.MalformedDelimitedText, IssueSeverity.Refusal, message);
}
