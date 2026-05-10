import { Button } from "@/components/ui/button";
import "./index.css";

export default function App() {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-6"
      style={{ backgroundColor: "#231F20" }}
    >
      <div className="flex items-center gap-3">
        <div className="w-2 h-10 rounded-full" style={{ backgroundColor: "#44C8F5" }} />
        <h1 className="text-4xl font-bold tracking-tight text-white">
          Daikin Cleaning Log{" "}
          <span style={{ color: "#44C8F5" }}>—</span>{" "}
          <span style={{ color: "#00A0E4" }}>Demo</span>
        </h1>
        <div className="w-2 h-10 rounded-full" style={{ backgroundColor: "#00A0E4" }} />
      </div>

      <Button
        style={{ backgroundColor: "#00A0E4" }}
        className="text-white font-semibold px-8 py-3 text-base hover:opacity-90 transition-opacity"
      >
        It works
      </Button>
    </div>
  );
}
