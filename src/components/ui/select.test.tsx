import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select"

describe("Select primitive label resolution & overflow protection", () => {
  it("displays SelectItem label content instead of raw enum key", () => {
    render(
      <Select value="AUDIO_ONLY">
        <SelectTrigger aria-label="Call mode">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="VIDEO">Audio + Video</SelectItem>
          <SelectItem value="AUDIO_ONLY">Audio-Only Huddle</SelectItem>
        </SelectContent>
      </Select>
    )

    const trigger = screen.getByRole("combobox", { name: /call mode/i })
    expect(trigger).toHaveTextContent("Audio-Only Huddle")
    expect(trigger).not.toHaveTextContent("AUDIO_ONLY")
    expect(trigger.className).toContain("min-w-0")
    expect(trigger.className).toContain("max-w-full")
    expect(trigger.className).toContain("overflow-hidden")
  })

  it("extracts concise title from multi-line stacked SelectItem content", () => {
    render(
      <Select value="GIT_PR_MERGED">
        <SelectTrigger aria-label="Trigger">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="GIT_PR_MERGED">
            <div className="flex flex-col">
              <span className="font-medium">Git Pull Request Merged</span>
              <span className="text-xs text-muted-foreground">
                Runs when a linked PR/MR is merged
              </span>
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
    )

    const trigger = screen.getByRole("combobox", { name: /trigger/i })
    expect(trigger).toHaveTextContent("Git Pull Request Merged")
    expect(trigger).not.toHaveTextContent("GIT_PR_MERGED")
    expect(trigger).not.toHaveTextContent("Runs when a linked PR/MR is merged")
  })
})
