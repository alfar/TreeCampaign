using Intake.Domain.Orders.Services;

namespace Intake.Test;

public class CsvPaymentParserTests
{
    private const string Header = "Transaction Type;Amount;Timestamp;Message;Payment Transaction ID;User Name;User Phone Number";
    private const string DanishHeader = "Type;Beløb;Tidsstempel;Besked;Transaktions ID;Kundenavn;Mobilnummer";

    private readonly CsvPaymentParser _parser = new();

    private static string Csv(params string[] rows) =>
        string.Join("\n", new[] { Header, DanishHeader }.Concat(rows));

    [Fact]
    public void Parse_PaymentRow_ReturnsParsedPayment()
    {
        var csv = Csv("Betaling;40.00;2026-11-22T15:15:10.522393+01:00;GUVJ;36980960777;Lissie Gulsot;xxxx 9118");

        var result = Assert.Single(_parser.Parse(csv));

        var payment = Assert.IsType<ParsedPayment>(result);
        Assert.Equal("GUVJ", payment.Message);
        Assert.Equal("Lissie Gulsot", payment.Sender.Name);
        Assert.Equal("36980960777", payment.TransactionId!.Value);
    }

    [Fact]
    public void Parse_FeeRows_AreSkippedWithoutFailures()
    {
        var csv = Csv(
            "Betaling;40.00;2026-11-22T20:50:15.542888+01:00;YWTG;36698962476;Lissie Gulsot;xxxx 0324",
            "Gebyr;-0.40;2026-11-22T20:50:15.542888+01:00;;36698962476;Lissie Gulsot;xxxx 0324",
            "Betaling;40.00;2026-11-22T17:25:49.310387+01:00;;36309961541;Lissie Gulsot;xxxx 9931",
            "Gebyr;-0.40;2026-11-22T17:25:49.310387+01:00;;36309961541;Lissie Gulsot;xxxx 9931");

        var results = _parser.Parse(csv);

        Assert.Equal(2, results.Count);
        Assert.All(results, r => Assert.IsType<ParsedPayment>(r));
    }

    [Fact]
    public void Parse_WithoutTransactionTypeColumn_ParsesAllRows()
    {
        var csv = string.Join("\n",
            "Amount;Timestamp;Message;Payment Transaction ID;User Name;User Phone Number",
            "Beløb;Tidsstempel;Besked;Transaktions ID;Kundenavn;Mobilnummer",
            "40.00;2026-11-22T15:15:10+01:00;GUVJ;1;Lissie Gulsot;xxxx 9118");

        var result = Assert.Single(_parser.Parse(csv));

        Assert.IsType<ParsedPayment>(result);
    }

    [Fact]
    public void Parse_InvalidAmountOnPaymentRow_ReturnsFailure()
    {
        var csv = Csv("Betaling;abc;2026-11-22T15:15:10+01:00;GUVJ;1;Lissie Gulsot;xxxx 9118");

        var result = Assert.Single(_parser.Parse(csv));

        var failure = Assert.IsType<PaymentParsingFailed>(result);
        Assert.Equal(3, failure.LineNumber);
    }

    [Fact]
    public void Parse_CommaDelimitedFile_ThrowsMissingColumn()
    {
        var csv = "Transaction Type,Amount,Timestamp\nType,Beløb,Tidsstempel\nBetaling,40.00,2026-11-22T15:15:10+01:00";

        var ex = Assert.Throws<InvalidOperationException>(() => _parser.Parse(csv));

        Assert.Contains("mangler kolonnen", ex.Message);
    }
}
