import { useParams } from "react-router";
import { ApiError } from "../api/errors";
import { useDefinitions } from "../api/queries";
import { DrawDay } from "../components/DrawDay";
import { ErrorBlock } from "../components/StatusBlocks";
import { makeDrawId, parseDrawId } from "../domain/drawId";

/** One draw on one date, by its draw id. Same sheet as the per-draw tabs. */
export function DrawPage() {
  const { drawId = "" } = useParams();
  const parsed = parseDrawId(drawId);
  const defs = useDefinitions();
  if (!parsed) return <ErrorBlock error={new ApiError("invalid_parameter", null, null, "malformed draw id")} />;
  const definition = defs.data?.data.find((d) => d.id === parsed.definitionId);
  return (
    <DrawDay
      key={drawId}
      definitionId={parsed.definitionId}
      definition={definition}
      date={parsed.date}
      hrefFor={(d) => `/draws/${encodeURIComponent(makeDrawId(parsed.definitionId, d))}`}
    />
  );
}
