"""Add resume evaluation tables."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "resume_evaluations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("resume_artifact_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("candidate_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("evaluation_engine", sa.String(length=100), nullable=False),
        sa.Column("engine_version", sa.String(length=100), nullable=True),
        sa.Column("role_name", sa.String(length=100), nullable=False),
        sa.Column("overall_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("max_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("ats_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("ats_max_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("raw_result", sa.JSON(), nullable=True),
        sa.ForeignKeyConstraint(["candidate_id"], ["candidate_profiles.id"], ),
        sa.ForeignKeyConstraint(["job_id"], ["jobs.id"], ),
        sa.ForeignKeyConstraint(["resume_artifact_id"], ["resume_artifacts.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_evaluations_candidate_id", "resume_evaluations", ["candidate_id"])
    op.create_index("ix_resume_evaluations_job_id", "resume_evaluations", ["job_id"])
    op.create_index("ix_resume_evaluations_resume_artifact_id", "resume_evaluations", ["resume_artifact_id"])

    op.create_table(
        "resume_evaluation_categories",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("evaluation_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("category_key", sa.String(length=100), nullable=False),
        sa.Column("category_label", sa.String(length=200), nullable=False),
        sa.Column("score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("max_score", sa.Integer(), nullable=False),
        sa.Column("evidence", sa.Text(), nullable=False),
        sa.Column("weight", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.ForeignKeyConstraint(["evaluation_id"], ["resume_evaluations.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_evaluation_categories_evaluation_id", "resume_evaluation_categories", ["evaluation_id"])

    op.create_table(
        "resume_evidence",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("evaluation_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("evidence_type", sa.String(length=100), nullable=False),
        sa.Column("evidence_text", sa.Text(), nullable=False),
        sa.Column("source_location", sa.String(length=200), nullable=True),
        sa.Column("relevance_score", sa.Numeric(precision=3, scale=2), nullable=True),
        sa.ForeignKeyConstraint(["evaluation_id"], ["resume_evaluations.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_evidence_evaluation_id", "resume_evidence", ["evaluation_id"])

    op.create_table(
        "resume_improvement_recommendations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("evaluation_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("problem", sa.Text(), nullable=False),
        sa.Column("evidence_from_resume", sa.Text(), nullable=False),
        sa.Column("relevant_job_requirement", sa.Text(), nullable=False),
        sa.Column("suggested_change", sa.Text(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("expected_impact", sa.Text(), nullable=False),
        sa.Column("needs_user_input", sa.Boolean(), nullable=False),
        sa.Column("misrepresentation_risk", sa.String(length=50), nullable=False),
        sa.Column("status", sa.String(length=50), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["evaluation_id"], ["resume_evaluations.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_improvement_recommendations_evaluation_id", "resume_improvement_recommendations", ["evaluation_id"])

    op.create_table(
        "resume_versions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("resume_artifact_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("file_path", sa.String(length=500), nullable=False),
        sa.Column("checksum", sa.String(length=64), nullable=True),
        sa.Column("file_type", sa.String(length=20), nullable=False),
        sa.Column("is_improved", sa.Boolean(), nullable=False),
        sa.Column("improvement_source_evaluation_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("approved_at", sa.DateTime(), nullable=True),
        sa.Column("approved_by_user", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(["improvement_source_evaluation_id"], ["resume_evaluations.id"], ),
        sa.ForeignKeyConstraint(["resume_artifact_id"], ["resume_artifacts.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_versions_resume_artifact_id", "resume_versions", ["resume_artifact_id"])

    op.create_table(
        "resume_version_comparisons",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("version_a_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("version_b_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("score_a", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("score_b", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("score_delta", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("ats_score_a", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("ats_score_b", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("category_deltas", sa.JSON(), nullable=True),
        sa.Column("added_content", sa.Text(), nullable=True),
        sa.Column("removed_content", sa.Text(), nullable=True),
        sa.Column("rewritten_content", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["version_a_id"], ["resume_versions.id"], ),
        sa.ForeignKeyConstraint(["version_b_id"], ["resume_versions.id"], ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_resume_version_comparisons_version_a_id", "resume_version_comparisons", ["version_a_id"])
    op.create_index("ix_resume_version_comparisons_version_b_id", "resume_version_comparisons", ["version_b_id"])

    op.create_table(
        "evaluation_rubrics",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("role_name", sa.String(length=100), nullable=False),
        sa.Column("position_title", sa.String(length=200), nullable=False),
        sa.Column("categories", sa.JSON(), nullable=False),
        sa.Column("bonus_max", sa.Integer(), nullable=False),
        sa.Column("bonus_rules", sa.JSON(), nullable=True),
        sa.Column("min_final_score", sa.Integer(), nullable=False),
        sa.Column("max_final_score", sa.Integer(), nullable=False),
        sa.Column("criteria_source", sa.Text(), nullable=False),
        sa.Column("system_message_source", sa.Text(), nullable=False),
        sa.Column("version", sa.String(length=50), nullable=False),
        sa.Column("source_commit", sa.String(length=100), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_evaluation_rubrics_role_name", "evaluation_rubrics", ["role_name"], unique=True)


def downgrade() -> None:
    op.drop_table("evaluation_rubrics")
    op.drop_table("resume_version_comparisons")
    op.drop_table("resume_versions")
    op.drop_table("resume_improvement_recommendations")
    op.drop_table("resume_evidence")
    op.drop_table("resume_evaluation_categories")
    op.drop_table("resume_evaluations")
