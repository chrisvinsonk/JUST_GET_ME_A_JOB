"""
ATS Compatibility Service — deterministic ATS compatibility analysis.
Separate from Hiring Agent scoring; measures parseability, keyword coverage,
and content quality.
"""

import re
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy.orm import Session

from app import models


class ATSCompatibilityService:
    """Deterministic ATS compatibility analysis service."""

    def analyze(self, resume_text: str, job_description: str,
                resume_artifact_id: str, job_id: str) -> Dict[str, Any]:
        """
        Run ATS compatibility analysis on a resume against a job description.

        Returns a dict with score, categories, critical issues, warnings,
        missing terms, and explanation.
        """
        # Extract keywords from job description
        job_keywords = self._extract_keywords(job_description)

        # Analyze resume text
        resume_lower = resume_text.lower()

        # Keyword coverage analysis
        keyword_analysis = self._analyze_keyword_coverage(resume_lower, job_keywords)

        # Parseability checks
        parseability = self._check_parseability(resume_text)

        # Content checks
        content_checks = self._check_content(resume_text, job_description)

        # Calculate scores
        parseability_score = parseability["score"]
        keyword_score = keyword_analysis["score"]
        content_score = content_checks["score"]
        section_score = parseability["section_recognition_score"]

        # Weighted overall score (0-100)
        overall_score = round(
            parseability_score * 0.30 +
            keyword_score * 0.40 +
            section_score * 0.20 +
            content_score * 0.10,
            1
        )

        categories = {
            "document_parseability": parseability_score,
            "keyword_coverage": keyword_score,
            "section_recognition": section_score,
            "content_clarity": content_score,
        }

        critical_issues = []
        warnings = []
        missing_terms = []

        # Add critical issues from parseability
        for issue in parseability.get("critical_issues", []):
            critical_issues.append(issue)

        # Add warnings
        for warning in parseability.get("warnings", []):
            warnings.append(warning)
        for warning in content_checks.get("warnings", []):
            warnings.append(warning)

        # Missing terms
        missing_terms = keyword_analysis.get("missing_terms", [])

        # Build explanation
        explanation = self._build_explanation(
            overall_score, categories, critical_issues, warnings, missing_terms
        )

        return {
            "score": overall_score,
            "max_score": 100,
            "categories": categories,
            "critical_issues": critical_issues,
            "warnings": warnings,
            "missing_terms": missing_terms,
            "explanation": explanation,
        }

    def _extract_keywords(self, job_description: str) -> Dict[str, List[str]]:
        """Extract and categorize keywords from a job description."""
        # Common technical skills and terms
        tech_skills = [
            "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust",
            "react", "angular", "vue", "node.js", "django", "flask", "spring",
            "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
            "sql", "postgresql", "mongodb", "redis", "elasticsearch",
            "git", "github", "jenkins", "ci/cd", "agile", "scrum",
            "rest", "graphql", "api", "microservices", "lambda",
        ]

        # Check what's actually in the JD
        found_skills = []
        jd_lower = job_description.lower()
        for skill in tech_skills:
            if skill in jd_lower:
                found_skills.append(skill)

        return {
            "technical_skills": found_skills,
            "all_keywords": found_skills,
        }

    def _analyze_keyword_coverage(self, resume_text: str,
                                   keywords: Dict[str, List[str]]) -> Dict[str, Any]:
        """Analyze how well resume keywords match job description keywords."""
        all_keywords = keywords.get("all_keywords", [])

        if not all_keywords:
            return {
                "score": 50,  # Neutral when no keywords to match
                "matched": [],
                "missing": [],
                "missing_terms": [],
                "total": 0,
            }

        matched = []
        missing = []

        for kw in all_keywords:
            if kw.lower() in resume_text:
                matched.append(kw)
            else:
                missing.append(kw)

        total = len(all_keywords)
        matched_count = len(matched)
        score = round((matched_count / total) * 100, 1) if total > 0 else 50

        return {
            "score": score,
            "matched": matched,
            "missing": missing,
            "missing_terms": missing,
            "total": total,
        }

    def _check_parseability(self, resume_text: str) -> Dict[str, Any]:
        """Check document parseability (structure, formatting)."""
        critical_issues = []
        warnings = []

        # Check for basic contact info
        has_email = bool(re.search(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', resume_text))
        has_phone = bool(re.search(r'(\+\d{1,2}\s)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}', resume_text))
        has_name = len(resume_text.split('\n')[0].strip()) > 0 if resume_text.split('\n') else False

        if not has_email:
            critical_issues.append("No email address found in resume")
        if not has_phone:
            critical_issues.append("No phone number found in resume")

        # Check for common section headers
        section_headers = [
            "experience", "work experience", "employment",
            "education", "skills", "projects",
            "summary", "professional summary",
            "certifications", "awards",
        ]

        found_sections = []
        resume_lower = resume_text.lower()
        for section in section_headers:
            if section in resume_lower:
                found_sections.append(section)

        section_score = round((len(found_sections) / len(section_headers)) * 100, 1)

        # Check for potential parsing problems
        if "table" in resume_lower or "\\tab" in resume_text:
            warnings.append("Resume may contain tables which can cause parsing issues")

        if resume_text.count('\n') < 5:
            warnings.append("Resume appears to have minimal structure")

        # Parseability score (0-100)
        contact_score = (int(has_email) + int(has_phone) + int(has_name)) / 3 * 100
        parseability_score = round((contact_score * 0.5) + (section_score * 0.5), 1)

        return {
            "score": parseability_score,
            "contact_found": {
                "email": has_email,
                "phone": has_phone,
                "name": has_name,
            },
            "sections_found": found_sections,
            "section_recognition_score": section_score,
            "critical_issues": critical_issues,
            "warnings": warnings,
        }

    def _check_content(self, resume_text: str, job_description: str) -> Dict[str, Any]:
        """Check content quality (achievements, action verbs, clarity)."""
        warnings = []
        score = 75  # Start with base score

        # Check for action verbs
        action_verbs = [
            "led", "managed", "developed", "created", "built", "implemented",
            "designed", "optimized", "reduced", "increased", "improved",
            "delivered", "launched", "architected", "engineered",
        ]

        resume_lower = resume_text.lower()
        action_verb_count = sum(1 for verb in action_verbs if verb in resume_lower)

        if action_verb_count < 3:
            warnings.append("Limited use of action verbs in experience descriptions")
            score -= 10

        # Check for quantified achievements (numbers with % or $)
        has_metrics = bool(re.search(r'\d+%|\$\d+|\d+x|\d+ users|\d+ customers', resume_text))
        if not has_metrics:
            warnings.append("Resume lacks quantified achievements/metrics")
            score -= 10

        # Check for generic statements
        generic_phrases = ["responsible for", "duties included", "worked on"]
        generic_count = sum(1 for phrase in generic_phrases if phrase in resume_lower)
        if generic_count > 3:
            warnings.append("Resume contains generic phrasing; consider more specific achievements")
            score -= 5

        score = max(0, min(100, score))

        return {
            "score": score,
            "action_verb_count": action_verb_count,
            "has_metrics": has_metrics,
            "warnings": warnings,
        }

    def _build_explanation(self, score: float, categories: Dict[str, float],
                           critical_issues: List[str], warnings: List[str],
                           missing_terms: List[str]) -> str:
        """Build a human-readable explanation of the ATS compatibility score."""
        parts = [f"Overall ATS compatibility score: {score}/100"]

        if critical_issues:
            parts.append(f"\nCritical issues ({len(critical_issues)}):")
            for issue in critical_issues:
                parts.append(f"  - {issue}")

        if warnings:
            parts.append(f"\nWarnings ({len(warnings)}):")
            for warning in warnings:
                parts.append(f"  - {warning}")

        if missing_terms:
            parts.append(f"\nMissing keywords ({len(missing_terms)}):")
            for term in missing_terms[:10]:
                parts.append(f"  - {term}")

        parts.append("\nCategory breakdown:")
        for cat, val in categories.items():
            parts.append(f"  - {cat.replace('_', ' ').title()}: {val}/100")

        return "\n".join(parts)
