from dataclasses import dataclass, field
import time


@dataclass
class ModelEndpointState:
    model_id: str
    tier: str  # "heavy" | "fast"
    weight: int
    rpm_limit: int
    tpm_limit: int
    in_flight: int = 0
    total_requests: int = 0
    total_tokens: int = 0
    failures: int = 0
    cooldown_until: float = 0.0
    _req_timestamps: list[float] = field(default_factory=list)
    _tok_events: list[tuple[float, int]] = field(default_factory=list)

    def _prune_window(self, now: float) -> None:
        cutoff = now - 60.0
        self._req_timestamps = [t for t in self._req_timestamps if t > cutoff]
        self._tok_events = [(t, tok) for (t, tok) in self._tok_events if t > cutoff]

    def can_accept(self, est_tokens: int, now: float) -> bool:
        if now < self.cooldown_until:
            return False
        self._prune_window(now)
        used_rpm = len(self._req_timestamps)
        used_tpm = sum(tok for _, tok in self._tok_events)
        return (used_rpm + 1) <= self.rpm_limit and (used_tpm + est_tokens) <= self.tpm_limit

    def record_dispatch(self, est_tokens: int, now: float) -> None:
        self._prune_window(now)
        self._req_timestamps.append(now)
        self._tok_events.append((now, est_tokens))
        self.in_flight += 1
        self.total_requests += 1

    def record_completion(self, actual_tokens: int, success: bool) -> None:
        self.in_flight = max(0, self.in_flight - 1)
        self.total_tokens += actual_tokens
        if success:
            self.failures = 0
        else:
            self.failures += 1
            if self.failures >= 2:
                self.cooldown_until = time.monotonic() + min(30.0, 5.0 * self.failures)
