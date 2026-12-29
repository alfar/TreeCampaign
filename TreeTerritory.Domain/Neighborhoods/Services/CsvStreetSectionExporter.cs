using System.Text;
using TreeTerritory.Domain.StreetSections;
using TreeTerritory.Domain.StreetSections.ValueObjects;

namespace TreeTerritory.Domain.Neighborhoods.Services;

public sealed record StreetSectionExportRow(
    string StreetName,
    string NeighborhoodName,
    StreetSection Section);

public interface ICsvStreetSectionExporter
{
    string Export(IEnumerable<StreetSectionExportRow> rows);
}

/// <summary>
/// Writes the same semicolon-delimited format <see cref="CsvStreetSectionParser"/> reads, plus a trailing
/// "Id" column that lets a re-import update the existing section instead of creating a duplicate.
/// </summary>
public class CsvStreetSectionExporter : ICsvStreetSectionExporter
{
    private static readonly string[] Header =
    [
        "Vejnavn", "Lige husnummer fra", "Lige husnummer til", "Ulige husnummer fra", "Ulige husnummer til",
        "Trailertype", "Kvarter", "Rækkefølge", "Sortering", "Id"
    ];

    public string Export(IEnumerable<StreetSectionExportRow> rows)
    {
        var builder = new StringBuilder();
        builder.Append(string.Join(';', Header)).Append("\r\n");

        var ordered = rows
            .OrderBy(r => r.NeighborhoodName, StringComparer.CurrentCultureIgnoreCase)
            .ThenBy(r => r.Section.SortOrder)
            .ThenBy(r => r.StreetName, StringComparer.CurrentCultureIgnoreCase);

        foreach (var row in ordered)
        {
            var section = row.Section;
            builder.Append(string.Join(';',
                Clean(row.StreetName),
                Format(section.EvenStartHouseNumber),
                Format(section.EvenEndHouseNumber),
                Format(section.OddStartHouseNumber),
                Format(section.OddEndHouseNumber),
                FormatTrailer(section.MaxTrailerSize),
                Clean(row.NeighborhoodName),
                section.SortOrder.ToString(System.Globalization.CultureInfo.InvariantCulture),
                section.Direction == Direction.Ascending ? "Stigende" : "Faldende",
                section.Id.Value.ToString())).Append("\r\n");
        }

        return builder.ToString();
    }

    // The parser has no quoting support, so delimiters and line breaks in free text must not leak into the file.
    private static string Clean(string value) =>
        value.Replace(';', ',').Replace('\r', ' ').Replace('\n', ' ').Trim();

    private static string Format(HouseNumber? houseNumber) => houseNumber?.ToString() ?? string.Empty;

    private static string FormatTrailer(TrailerSize size) => size switch
    {
        TrailerSize.Small => "Lille",
        TrailerSize.Large => "Stor",
        TrailerSize.Runner => "Løber",
        _ => "Boogie"
    };
}
