using System.Text;

namespace SitkaP1.Core.WoodlandImport.Uploads;

/// <summary>A parsed CSV/TSV table: one header row plus data rows that all have the header's field count.</summary>
internal sealed record DelimitedTextTable(
    char Delimiter,
    IReadOnlyList<string> Header,
    IReadOnlyList<string[]> Rows,
    IReadOnlyList<int> RowLineNumbers);

/// <summary>
/// Small RFC 4180 reader for UTF-8 CSV/TSV uploads. The delimiter is a tab when the header line holds an unquoted tab,
/// otherwise a comma. Quoted fields may contain delimiters, doubled quotes and line breaks. CR, LF and CRLF all end a
/// row. Completely empty lines are skipped. Anything else that does not follow the rules is refused, never repaired.
/// </summary>
internal static class DelimitedTextParser
{
    public static bool TryParse(
        string text,
        int maxDataRows,
        List<ImportValidationIssue> issues,
        out DelimitedTextTable? table)
    {
        table = null;
        char delimiter = DetectDelimiter(text);

        var rows = new List<string[]>();
        var lineNumbers = new List<int>();
        string[]? header = null;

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
                        header = current.ToArray();
                    }
                    else
                    {
                        if (current.Count != header.Length)
                        {
                            issues.Add(new ImportValidationIssue(
                                UploadIssueCodes.RowFieldCountMismatch,
                                IssueSeverity.Refusal,
                                $"Row on line {rowStartLine} has {current.Count} fields but the header has {header.Length}."));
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

    /// <summary>Returns the trimmed, lower-case header line fields without parsing data rows (used for format detection).</summary>
    internal static IReadOnlyList<string> ReadHeaderNames(string text)
    {
        var issues = new List<ImportValidationIssue>();
        int end = 0;
        bool inQuotes = false;
        while (end < text.Length)
        {
            char c = text[end];
            if (c == '"') inQuotes = !inQuotes;
            else if (!inQuotes && (c == '\n' || c == '\r')) break;
            end++;
        }

        if (!TryParse(text[..end], 0, issues, out DelimitedTextTable? table) || table is null)
        {
            return Array.Empty<string>();
        }

        return table.Header.Select(UploadFieldParsing.NormalizeHeader).ToArray();
    }

    private static ImportValidationIssue Refusal(string message) =>
        new(UploadIssueCodes.MalformedDelimitedText, IssueSeverity.Refusal, message);
}
