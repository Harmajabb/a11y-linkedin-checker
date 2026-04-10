import {
	AlertOctagon,
	AlertTriangle,
	FileText,
	Hash,
	Image,
	Info,
	Lightbulb,
	PartyPopper,
	Smile,
	ThumbsUp,
	XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import type { AnalysisReport, Issue } from "../types/analysis";
import "./Report.css";

interface ReportProps {
	report: AnalysisReport;
}

export default function Report({ report }: ReportProps) {
	return (
		<div className="report">
			{/* Score global */}
			<div className="score-section">
				<div className="score-circle" data-grade={report.grade.toLowerCase()}>
					<span className="score-value">{report.score}</span>
					<span className="score-label">/100</span>
				</div>
				<div className="grade-badge" data-grade={report.grade.toLowerCase()}>
					{report.grade}
				</div>
			</div>

			{/* Barre de progression */}
			<div className="progress-bar">
				<div
					className="progress-fill"
					style={{
						width: `${report.score}%`,
						backgroundColor: getScoreColor(report.score),
					}}
				/>
			</div>

			{/* Détails de l'analyse */}
			<div className="details-section">
				<DetailCard
					icon={<Image size={20} color="#6b7280" />}
					title="Images"
					value={`${report.details.images.length} analysée(s)`}
				/>
				<DetailCard
					icon={<FileText size={20} color="#6b7280" />}
					title="Lisibilité"
					value={report.details.readability.level}
					subtitle={`${report.details.readability.score}/100`}
				/>
				<DetailCard
					icon={<Smile size={20} color="#6b7280" />}
					title="Emojis"
					value={`${report.details.emojiCount}`}
					status={report.details.emojiCount > 10 ? "warning" : "ok"}
				/>
				<DetailCard
					icon={<Hash size={20} color="#6b7280" />}
					title="Hashtags"
					value={`${report.details.hashtagCount}`}
					status={report.details.hashtagsAtEnd ? "ok" : "warning"}
				/>
			</div>

			{/* Liste des problèmes */}
			{report.issues.length > 0 && (
				<div className="issues-section">
					<h3 className="section-title">
						<AlertTriangle size={16} color="#f59e0b" />
						Problèmes détectés ({report.issues.length})
					</h3>
					<div className="issues-list">
						{report.issues.map((issue) => (
							<IssueCard
								key={`${issue.severity}-${issue.message}-${issue.element ?? ""}`}
								issue={issue}
							/>
						))}
					</div>
				</div>
			)}

			{/* Suggestions */}
			{report.suggestions.length > 0 && (
				<div className="suggestions-section">
					<h3 className="section-title">
						<Lightbulb size={16} color="#3b82f6" />
						Suggestions d'amélioration
					</h3>
					<ul className="suggestions-list">
						{report.suggestions.map((suggestion) => (
							<li key={suggestion}>{suggestion}</li>
						))}
					</ul>
				</div>
			)}

			{/* Message selon le score */}
			<div className="footer-message">
				{report.score >= 80 && (
					<>
						<PartyPopper size={16} /> Excellent travail ! Votre post est très
						accessible.
					</>
				)}
				{report.score >= 60 && report.score < 80 && (
					<>
						<ThumbsUp size={16} /> Bon score ! Quelques ajustements pour
						perfectionner.
					</>
				)}
				{report.score >= 40 && report.score < 60 && (
					<>
						<AlertTriangle size={16} /> Des améliorations sont nécessaires pour
						une meilleure accessibilité.
					</>
				)}
				{report.score < 40 && (
					<>
						<AlertOctagon size={16} /> Attention : ce post présente des
						problèmes d'accessibilité importants.
					</>
				)}
			</div>
		</div>
	);
}

interface DetailCardProps {
	icon: ReactNode;
	title: string;
	value: string;
	subtitle?: string;
	status?: "ok" | "warning" | "error";
}

function DetailCard({ icon, title, value, subtitle, status }: DetailCardProps) {
	return (
		<div className="detail-card" data-status={status}>
			<span className="detail-icon">{icon}</span>
			<div className="detail-content">
				<div className="detail-title">{title}</div>
				<div className="detail-value">{value}</div>
				{subtitle && <div className="detail-subtitle">{subtitle}</div>}
			</div>
		</div>
	);
}

interface IssueCardProps {
	issue: Issue;
}

function IssueCard({ issue }: IssueCardProps) {
	const severityIcons: Record<string, ReactNode> = {
		high: <XCircle size={16} color="#ef4444" />,
		medium: <AlertTriangle size={16} color="#f59e0b" />,
		low: <Info size={16} color="#fbbf24" />,
	};

	const severityLabels = {
		high: "Critique",
		medium: "Moyen",
		low: "Mineur",
	};

	return (
		<div className="issue-card" data-severity={issue.severity}>
			<div className="issue-header">
				<span className="issue-icon">{severityIcons[issue.severity]}</span>
				<span className="issue-severity">{severityLabels[issue.severity]}</span>
			</div>
			<div className="issue-message">{issue.message}</div>
			{issue.element && (
				<div className="issue-element">
					<code>{issue.element.substring(0, 60)}...</code>
				</div>
			)}
		</div>
	);
}

function getScoreColor(score: number): string {
	if (score >= 80) return "#10b981"; // green
	if (score >= 60) return "#3b82f6"; // blue
	if (score >= 40) return "#f59e0b"; // orange
	return "#ef4444"; // red
}
