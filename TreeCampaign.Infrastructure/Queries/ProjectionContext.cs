using Microsoft.EntityFrameworkCore;
using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.ExternalReferences;
using TreeCampaign.Domain.Stops;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Domain.Teams.ValueObjects;
using TreeCampaign.Infrastructure.Queries;
using TreeCampaign.Infrastructure.ValueConverters;
using TeamMember = TreeCampaign.Domain.TeamMembers.TeamMember;
using TeamStatus = TreeCampaign.Domain.Teams.TeamStatus;
using TeamKind = TreeCampaign.Domain.Teams.TeamKind;
using TrailerSize = TreeCampaign.Domain.Teams.TrailerSize;
using TreeCampaign.Domain.Teams;

public class ProjectionContext(DbContextOptions<ProjectionContext> options) : DbContext(options)
{
    public class StopProjection
    {
        public required StopId Id { get; init; }
        public required Address Address { get; init; }
        public required TreeCount Amount { get; init; }
        public required string StopType { get; init; }
        public required StopKind Kind { get; init; }
        public TeamId? AssignedTeamId { get; init; }
        public ReasonText? UnresolvedReason { get; init; }

        public static StopProjection From(UnassignedStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Unassigned.ToString(),
            };

        public static StopProjection From(AssignedStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Assigned.ToString(),
                AssignedTeamId = stop.AssignedTeamId,
            };

        public static StopProjection From(CollectedStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Collected.ToString(),
            };

        public static StopProjection From(DeliveredStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Delivered.ToString(),
                AssignedTeamId = stop.DeliveredByTeamId,
            };

        public static StopProjection From(AbandonedStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Abandoned.ToString(),
            };

        public static StopProjection From(UnresolvedStop stop) =>
            new()
            {
                Id = stop.Id,
                Address = stop.Address,
                Amount = stop.Amount,
                Kind = stop.Kind,
                StopType = IStopQueries.State.Unresolved.ToString(),
                AssignedTeamId = stop.UnresolvedByTeamId,
                UnresolvedReason = stop.UnresolvedReason,
            };
    }

    public class CampaignProjection
    {
        public required CampaignId Id { get; init; }
        public required CampaignSeason Season { get; init; }
        public TerritoryRef? TerritoryId { get; init; }
        public required ScoutGroupRef ScoutGroupId { get; init; }
        public DateOnly? CollectionDate { get; init; }
        public MoneyAmount? PricePerTree { get; init; }
        public string? Title { get; init; }
        public DateTimeOffset? LastOrderDateTime { get; init; }

        // Mirrors Campaign.IsIntakeOpenAt for the read side.
        public bool IsIntakeOpenAt(DateTimeOffset now) => LastOrderDateTime is null || now <= LastOrderDateTime;
    }

    public class TeamProjection
    {
        public required TeamId Id { get; init; }
        public required TeamName Name { get; init; }
        public TeamStatus Status { get; init; } = TeamStatus.Active;
        public required TeamKind Kind { get; init; }
        public bool? IsTrailerFull { get; init; }
        public TrailerSize? TrailerSize { get; init; }
        public required TreeCount CurrentExtraTrees { get; init; }
        public required TreeCount TotalExtraTrees { get; init; }

        private List<TeamMember> _members = [];
        public IReadOnlyCollection<TeamMember> Members => _members;

        public static TeamProjection FromTeam(TeamBase team)
        {
            var trailerTeam = team as TrailerTeam;

            return new TeamProjection
            {
                Id = team.Id,
                Name = team.Name,
                Status = team.Status,
                Kind = trailerTeam != null ? TeamKind.Trailer : TeamKind.Walking,
                IsTrailerFull = trailerTeam?.IsTrailerFull,
                TrailerSize = trailerTeam?.TrailerSize,
                CurrentExtraTrees = team.CurrentExtraTrees,
                TotalExtraTrees = team.TotalExtraTrees,
                _members = team.Members.ToList(),
            };
        }
    }

    private DbSet<CampaignProjection> CampaignProjections { get; set; }

    private DbSet<StopProjection> StopProjections { get; set; }
    private DbSet<TeamProjection> TeamProjections { get; set; }

    public IQueryable<CampaignProjection> Campaigns => CampaignProjections.AsNoTracking();

    public IQueryable<StopProjection> Stops => StopProjections.AsNoTracking();

    public IQueryable<TeamProjection> Teams => TeamProjections.AsNoTracking();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StopProjection>().HasKey(s => s.Id);

        modelBuilder
            .Entity<StopProjection>()
            .ToTable("Stops")
            .Property<CampaignId>("CampaignId")
            .HasConversion(new CampaignIdValueConverter());

        modelBuilder
            .Entity<StopProjection>()
            .Property(s => s.Id)
            .HasConversion(new StopIdValueConverter());

        modelBuilder
            .Entity<StopProjection>()
            .ComplexProperty(
                s => s.Address,
                a =>
                {
                    a.Property(p => p.DisplayName).HasColumnName("AddressDisplayName");
                    a.Property(p => p.Latitude).HasColumnName("AddressLatitude").HasPrecision(9, 6);
                    a.Property(p => p.Longitude).HasColumnName("AddressLongitude").HasPrecision(9, 6);
                    a.Property(p => p.StreetSectionId).HasColumnName("StreetSectionId").HasConversion(new StreetSectionRefValueConverter());
                }
            );
        modelBuilder
            .Entity<StopProjection>()
            .Property(s => s.Amount)
            .HasConversion(new TreeCountValueConverter());
        modelBuilder.Entity<StopProjection>().Property(s => s.StopType);
        modelBuilder.Entity<StopProjection>().Property(s => s.Kind).HasConversion<string>();
        modelBuilder
            .Entity<StopProjection>()
            .Property(s => s.AssignedTeamId)
            .HasConversion(new NullableTeamIdValueConverter());
        modelBuilder
            .Entity<StopProjection>()
            .Property(s => s.UnresolvedReason)
            .HasConversion(new NullableReasonTextValueConverter());

        modelBuilder.Entity<CampaignProjection>().HasKey(c => c.Id);
        modelBuilder
            .Entity<CampaignProjection>()
            .Property(c => c.Id)
            .HasConversion(new CampaignIdValueConverter());
        modelBuilder
            .Entity<CampaignProjection>()
            .Property(c => c.Season)
            .HasConversion(new CampaignSeasonValueConverter());
        modelBuilder
            .Entity<CampaignProjection>()
            .Property(c => c.TerritoryId)
            .HasConversion(new NullableTerritoryRefValueConverter());
        modelBuilder
            .Entity<CampaignProjection>()
            .Property(c => c.ScoutGroupId)
            .HasConversion(new ScoutGroupRefValueConverter());
        modelBuilder.Entity<CampaignProjection>().Property(c => c.CollectionDate);
        modelBuilder
            .Entity<CampaignProjection>()
            .Property(c => c.PricePerTree)
            .HasConversion(new NullableMoneyAmountValueConverter())
            .HasPrecision(18, 2);
        modelBuilder.Entity<CampaignProjection>().Property(c => c.Title).HasMaxLength(200);
        modelBuilder.Entity<CampaignProjection>().Property(c => c.LastOrderDateTime);
        modelBuilder.Entity<CampaignProjection>().ToTable("Campaigns");

        modelBuilder.Entity<TeamProjection>().HasKey(t => t.Id);
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.Id)
            .HasConversion(new TeamIdValueConverter());

        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.Name)
            .HasConversion(new TeamNameValueConverter());
        modelBuilder
            .Entity<TeamProjection>()
            .Property<CampaignId>("CampaignId")
            .HasConversion(new CampaignIdValueConverter());
        modelBuilder.Entity<TeamProjection>().ToTable("Teams");
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.Status)
            .HasConversion<byte>()
            .HasDefaultValue(TeamStatus.Active);
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.Kind)
            .HasColumnName("TeamKind")
            .HasConversion<string>();
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.IsTrailerFull);
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.TrailerSize)
            .HasConversion<byte?>();
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.CurrentExtraTrees)
            .HasConversion(new TreeCountValueConverter());
        modelBuilder
            .Entity<TeamProjection>()
            .Property(t => t.TotalExtraTrees)
            .HasConversion(new TreeCountValueConverter());

        modelBuilder.Entity<TeamMember>(m =>
        {
            m.ToTable("TeamMembers");
            m.HasKey(x => x.Id);
            m.Property(x => x.Id).HasConversion(new TeamMemberIdValueConverter());
            m.Property(x => x.Name);
            m.Property(x => x.ScoutRelativeName);
            m.Property(x => x.PhoneNumber);
            m.Property(x => x.TeamId).HasConversion(new TeamIdValueConverter());
        });

        modelBuilder.Entity<TeamProjection>()
            .HasMany(t => t.Members)
            .WithOne()
            .HasForeignKey(m => m.TeamId);

        modelBuilder.Entity<TeamProjection>()
            .Navigation(t => t.Members)
            .HasField("_members")
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }

    public override int SaveChanges() =>
        throw new InvalidOperationException("ProjectionContext is read-only");

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("ProjectionContext is read-only");
}
