"""add multi-agent collaborative workplace tables

Revision ID: 0003_collaborative_workplace
Revises: 0002_personal_production
Create Date: 2026-12-08 13:25:00
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0003_collaborative_workplace"
down_revision = "0002_personal_production"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agent_profiles",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("agent_id", sa.String(64), sa.ForeignKey("office_agents.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("display_name", sa.String(128), nullable=False),
        sa.Column("department", sa.String(64), nullable=False),
        sa.Column("role", sa.String(128), nullable=False),
        sa.Column("personality_config", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("avatar_url", sa.String(256), nullable=True),
        sa.Column("is_active", sa.Integer(), nullable=False, server_default="1"),
    )
    op.create_index("ix_agent_profiles_agent_id", "agent_profiles", ["agent_id"])
    op.create_index("ix_agent_profiles_department", "agent_profiles", ["department"])

    op.create_table(
        "conversations",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("conversation_type", sa.String(32), nullable=False, server_default="team"),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("related_task_id", sa.String(64), nullable=True),
        sa.Column("source_kind", sa.String(32), nullable=False, server_default="confirmed_production"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_conversations_conversation_type", "conversations", ["conversation_type"])
    op.create_index("ix_conversations_related_task_id", "conversations", ["related_task_id"])

    op.create_table(
        "conversation_participants",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("conversation_id", sa.String(64), sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("participant_role", sa.String(32), nullable=False, server_default="member"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_conversation_participants_conversation_id", "conversation_participants", ["conversation_id"])
    op.create_index("ix_conversation_participants_agent_id", "conversation_participants", ["agent_id"])

    op.create_table(
        "messages",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("conversation_id", sa.String(64), sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_id", sa.String(64), nullable=False),
        sa.Column("receiver_id", sa.String(64), nullable=True),
        sa.Column("department_id", sa.String(64), nullable=True),
        sa.Column("message_type", sa.String(48), nullable=False, server_default="work_discussion"),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("related_task_id", sa.String(64), nullable=True),
        sa.Column("context_ref", sa.String(256), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="delivered"),
        sa.Column("priority", sa.String(16), nullable=False, server_default="normal"),
        sa.Column("source_kind", sa.String(32), nullable=False, server_default="confirmed_production"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_messages_conversation_id", "messages", ["conversation_id"])
    op.create_index("ix_messages_sender_id", "messages", ["sender_id"])
    op.create_index("ix_messages_receiver_id", "messages", ["receiver_id"])
    op.create_index("ix_messages_department_id", "messages", ["department_id"])
    op.create_index("ix_messages_related_task_id", "messages", ["related_task_id"])
    op.create_index("ix_messages_created_at", "messages", ["created_at"])

    op.create_table(
        "meetings",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("conversation_id", sa.String(64), nullable=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("agenda", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(32), nullable=False, server_default="in_progress"),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
    )
    op.create_index("ix_meetings_status", "meetings", ["status"])

    op.create_table(
        "meeting_participants",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("meeting_id", sa.String(64), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("attendance_status", sa.String(32), nullable=False, server_default="attending"),
    )
    op.create_index("ix_meeting_participants_meeting_id", "meeting_participants", ["meeting_id"])
    op.create_index("ix_meeting_participants_agent_id", "meeting_participants", ["agent_id"])

    op.create_table(
        "meeting_action_items",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("meeting_id", sa.String(64), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("assigned_agent_id", sa.String(64), nullable=False),
        sa.Column("task_description", sa.Text(), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="open"),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_meeting_action_items_meeting_id", "meeting_action_items", ["meeting_id"])

    op.create_table(
        "agent_activities",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("agent_id", sa.String(64), nullable=False),
        sa.Column("activity_type", sa.String(48), nullable=False),
        sa.Column("related_task_id", sa.String(64), nullable=True),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_agent_activities_agent_id", "agent_activities", ["agent_id"])
    op.create_index("ix_agent_activities_activity_type", "agent_activities", ["activity_type"])


def downgrade() -> None:
    op.drop_table("agent_activities")
    op.drop_table("meeting_action_items")
    op.drop_table("meeting_participants")
    op.drop_table("meetings")
    op.drop_table("messages")
    op.drop_table("conversation_participants")
    op.drop_table("conversations")
    op.drop_table("agent_profiles")
