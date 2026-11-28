namespace back.Models;

public sealed class LogAudit
{
    public int Id { get; set; }
    public DateTime DateCreation { get; set; } = DateTime.UtcNow;
    public string Auteur { get; set; } = "Système";
    public string Categorie { get; set; } = null!;
    public string Action { get; set; } = null!;
    public string Details { get; set; } = "";
    public string Severite { get; set; } = "Info";
}
