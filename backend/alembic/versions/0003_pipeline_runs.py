"""Add pipeline_runs table for the automated application pipeline."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pipeline_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("candidate_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("campaign_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("roles", sa.JSON(), nullable=True),
        sa.Column("locations", sa.JSON(), nullable=True),
        sa.Column("work_mode", sa.String(length=50), nullable=True),
        sa.Column("seniority", sa.String(length=50), nullable=True),
        sa.Column("min_target", sa.Integer(), nullable=False),
        sa.Column("score_threshold", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("auto_apply", sa.Boolean(), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("progress_pct", sa.Integer(), nullable=False),
        sa.Column("jobs_discovered", sa.Integer(), nullable=False),
        sa.Column("jobs_scored", sa.Integer(), nullable=False),
        sa.Column("jobs_tailored", sa.Integer(), nullable=False),
        sa.Column("jobs_applied", sa.Integer(), nullable=False),
        sa.Column("results", sa.JSON(), nullable=True),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["campaign_id"], ["campaigns.id"], ),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidate_profiles.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_pipeline_runs_candidate_id", "pipeline_runs", ["candidate_id"])
    op.create_index("ix_pipeline_runs_campaign_id", "pipeline_runs", ["campaign_id"])


def downgrade() -> None:
    op.drop_index("ix_pipeline_runs_campaign_id", table_name="pipeline_runs")
    op.drop_index("ix_pipeline_runs_candidate_id", table_name="pipeline_runs")
    op.drop_table("pipeline_runs")
