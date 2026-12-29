using TreeTerritory.Domain.Neighborhoods;
using TreeTerritory.Domain.Neighborhoods.Services;
using TreeTerritory.Domain.Streets.ValueObjects;
using TreeTerritory.Domain.StreetSections;
using TreeTerritory.Domain.StreetSections.ValueObjects;
using TreeTerritory.Domain.Territories.ValueObjects;

namespace TreeTerritory.Test;

public class CsvStreetSectionTests
{
    private const string Header = "Vejnavn;Lige husnummer fra;Lige husnummer til;Ulige husnummer fra;Ulige husnummer til;Trailertype;Kvarter;Rækkefølge;Sortering";

    [Fact]
    public void Parse_WithoutIdColumn_LeavesStreetSectionIdNull()
    {
        var result = new CsvStreetSectionParser().Parse($"{Header}\nBakkevej;2;20;1;19;Lille;Nord;1;Stigende");

        var row = Assert.IsType<ParsedStreetSection>(Assert.Single(result));
        Assert.Null(row.StreetSectionId);
    }

    [Fact]
    public void Parse_WithInvalidId_Fails()
    {
        var result = new CsvStreetSectionParser().Parse($"{Header};Id\nBakkevej;2;20;1;19;Lille;Nord;1;Stigende;not-a-guid");

        Assert.IsType<StreetSectionParsingFailed>(Assert.Single(result));
    }

    [Fact]
    public void Export_ThenParse_RoundTripsAllFieldsIncludingId()
    {
        var neighborhood = Neighborhood.Create(TerritoryId.From(Guid.NewGuid()), "Nord");
        neighborhood.AddStreetSection(StreetId.From(Guid.NewGuid()),
            HouseNumber.Parse("2"), null, HouseNumber.Parse("1"), HouseNumber.Parse("19A"),
            3, Direction.Descending, TrailerSize.Runner);
        var section = neighborhood.StreetSections.Single();

        var csv = new CsvStreetSectionExporter().Export([new StreetSectionExportRow("Bakkevej", "Nord", section)]);
        var row = Assert.IsType<ParsedStreetSection>(Assert.Single(new CsvStreetSectionParser().Parse("\uFEFF" + csv)));

        Assert.Equal("Bakkevej", row.StreetName);
        Assert.Equal("Nord", row.NeighborhoodName);
        Assert.Equal(section.EvenStartHouseNumber, row.EvenStartHouseNumber);
        Assert.Null(row.EvenEndHouseNumber);
        Assert.Equal(section.OddStartHouseNumber, row.OddStartHouseNumber);
        Assert.Equal(section.OddEndHouseNumber, row.OddEndHouseNumber);
        Assert.Equal(3, row.SortOrder);
        Assert.Equal(Direction.Descending, row.Direction);
        Assert.Equal(TrailerSize.Runner, row.MaxTrailerSize);
        Assert.Equal(section.Id.Value, row.StreetSectionId);
    }
}
