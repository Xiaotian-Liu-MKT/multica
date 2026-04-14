package agent

import (
	"log/slog"
	"strings"
	"testing"
)

func TestLogWriterCapturesRecentTail(t *testing.T) {
	t.Parallel()

	w := newLogWriter(slog.Default(), "[test] ")
	w.maxLines = 3

	_, _ = w.Write([]byte("line-1\nline-2\n"))
	_, _ = w.Write([]byte("line-3\nline-4\n"))

	got := w.Tail()
	want := "line-2\nline-3\nline-4"
	if got != want {
		t.Fatalf("got tail %q, want %q", got, want)
	}
}

func TestLogWriterTailStaysBounded(t *testing.T) {
	t.Parallel()

	w := newLogWriter(slog.Default(), "[test] ")
	w.maxLines = 2

	_, _ = w.Write([]byte("one\ntwo\nthree\nfour\n"))

	got := w.Tail()
	if got != "three\nfour" {
		t.Fatalf("got tail %q, want %q", got, "three\nfour")
	}
	if strings.Count(got, "\n")+1 != 2 {
		t.Fatalf("expected bounded tail with 2 lines, got %q", got)
	}
}
