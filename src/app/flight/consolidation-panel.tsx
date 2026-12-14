import type { ConsolidationScreen } from "@/mechanics/consolidation";
import { ConsolidationCannot, ConsolidationFailed, ToDebrief } from "./consolidation-failure";
import { ConsolidationView } from "./consolidation-view";
import { FlightEndedPanel } from "./flight-ended-panel";
import { WaitForChange } from "./wait-for-change";

function Content({ screen }: { screen: ConsolidationScreen }) {
  switch (screen.stands) {
    case "failed":
      return <ConsolidationFailed key={screen.nextRetry} nextRetry={screen.nextRetry} />;
    case "cannot":
      return <ConsolidationCannot />;
    case "writing":
    case "shown":
      return (
        <ConsolidationView view={screen.view}>
          {screen.view === null ? (
            <WaitForChange stands="begun" awaiting="ended" consolidation={screen.stands} />
          ) : (
            <ToDebrief />
          )}
        </ConsolidationView>
      );
  }
}

// IF-33 to IF-37
export function ConsolidationPanel({ screen }: { screen: ConsolidationScreen }) {
  return (
    <FlightEndedPanel>
      <Content screen={screen} />
    </FlightEndedPanel>
  );
}
