import { Navbar } from "@/components/Navbar";
import { SimulatorWorkspace } from "@/components/SimulatorWorkspace";

export default function SimulatorPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0F172A]">
      <Navbar />
      <main>
        <SimulatorWorkspace />
      </main>
    </div>
  );
}
