import { WORDS } from "@/authored/interface-words";
import { Button } from "@/components/ui/button";
import type { ConsolidationScreen } from "@/mechanics/consolidation";
import { ConsolidationView } from "./consolidation-view";
import { FlightEndedPanel } from "./flight-ended-panel";
import { WaitForChange } from "./wait-for-change";

// IF-33 to IF-35, IF-37
export function ConsolidationPanel({ screen }: { screen: ConsolidationScreen }) {
  return (
    <FlightEndedPanel>
      <ConsolidationView view={screen.view}>
        {screen.view === null ? (
          <WaitForChange stands="begun" awaiting="ended" consolidation={screen.stands} />
        ) : (
          <form method="post" action="/flight/consolidation/to-debrief" className="flex justify-end">
            <Button type="submit" size="lg" className="rounded-xl">
              {WORDS["consolidation.to-debrief"]}
            </Button>
          </form>
        )}
      </ConsolidationView>
    </FlightEndedPanel>
  );
}
