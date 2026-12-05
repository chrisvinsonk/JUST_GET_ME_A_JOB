"""
Job adapter — translates between just-get-me-a-job Job model and
job description text for Hiring Agent evaluation.
"""

from typing import Optional
from uuid import UUID


def job_to_description(job) -> str:
    """
    Convert a Job model to a job description string for evaluation.
    Includes title, company, location, description, and any raw data.
    """
    parts = []

    if job.title:
        parts.append(f"Job Title: {job.title}")
    if job.company:
        parts.append(f"Company: {job.company}")
    if job.location:
        parts.append(f"Location: {job.location}")
    if job.description:
        parts.append(f"Job Description:\n{job.description}")
    if job.seniority:
        parts.append(f"Seniority: {job.seniority}")
    if job.work_mode:
        parts.append(f"Work Mode: {job.work_mode}")

    # Include any raw data that might contain additional job details
    if job.raw_data:
        raw = job.raw_data
        if isinstance(raw, dict):
            for key, value in raw.items():
                if key not in ("title", "company", "location", "description", "seniority", "work_mode"):
                    parts.append(f"{key.replace('_', ' ').title()}: {value}")

    return "\n\n".join(parts)


def select_role_for_job(job, available_roles: list) -> str:
    """
    Select the appropriate role configuration based on job title and description.
    Returns the role name (directory name under roles/).
    """
    title_lower = (job.title or "").lower()
    desc_lower = (job.description or "").lower()

    # Map job titles to role configurations
    role_keywords = {
        "software_engineer": ["software engineer", "backend", "frontend", "full stack", "full-stack"],
        "ai_ml_engineer": ["ai engineer", "ml engineer", "machine learning", "ai/ml", "llm"],
        "data_engineer": ["data engineer", "data platform", "etl", "data pipeline"],
        "devops_engineer": ["devops", "site reliability", "sre", "platform engineer"],
        "platform_engineer": ["platform engineer", "infrastructure engineer", "cloud engineer"],
        "technical_product_engineer": ["technical product engineer", "tpe"],
        "enterprise_systems_engineer": ["enterprise systems", "sap", "erp"],
    }

    combined_text = f"{title_lower} {desc_lower}"

    best_role = "software_engineer"
    best_score = 0

    for role_name, keywords in role_keywords.items():
        score = sum(1 for kw in keywords if kw in combined_text)
        if score > best_score:
            best_score = score
            best_role = role_name

    # Only return role if it exists in available_roles
    if best_role in available_roles:
        return best_role

    return "software_engineer" if "software_engineer" in available_roles else available_roles[0] if available_roles else "software_engineer"
