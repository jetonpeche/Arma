using System.Text.Json.Serialization;

namespace back.ModelsExport;

public sealed class LogAuditReponse
{
    public required int Id { get; init; }
    public required string Date { get; init; }
    public required string Auteur { get; init; }
    public required string Categorie { get; init; }
    public required string Action { get; init; }
    public required string Details { get; init; }
    public required string Severite { get; init; }
}

[JsonSerializable(typeof(LogAuditReponse[]))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class LogAuditReponseContext : JsonSerializerContext { }
