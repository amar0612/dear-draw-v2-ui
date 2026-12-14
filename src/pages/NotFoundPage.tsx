import { Link } from "react-router";

export function NotFoundPage({ title = "Page not found", text = "That page doesn't exist." }: { title?: string; text?: string }) {
  return (
    <div className="status-block">
      <p className="status-block__title">{title}</p>
      <p className="status-block__text">{text}</p>
      <Link className="btn btn--primary" to="/">Go to dashboard</Link>
    </div>
  );
}
