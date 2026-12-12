# Design system

## Direction

An original sci-fi battle console: midnight-green surfaces, luminous lime controls,
and restrained cyan, violet, and gold signals. Card art uses locally generated,
non-specific SVG alien portraits and gradients; it is not official franchise
artwork or a likeness of an actor or character design.

## Tokens

The interface uses `--ink: #080f10`, `--surface: #101d1c`,
`--surface-raised: #192b28`, `--line: #34514a`, `--lime: #a4ff4f`,
`--text: #f2f9ec`, `--muted: #a9bdb2`, and `--danger: #ff8580`.
Spacing follows a 4/8/12/16/24/32px scale.

## Typography and components

System sans-serif stacks avoid external font requests and provide local fallbacks.
Display headings use a heavy, slightly condensed system weight. Shared components
include the top status bar, action tiles, card tiles, stat rows, modal panels, and
the battle card slot. Cards keep a fixed portrait proportion when hidden or revealed.

## Layout

The hub is centered in a maximum-width shell. In battle, your card is shown at full size in the
profile-card style (blurred backdrop, sprite sized to the art frame, two-column stat grid) and the stat
tiles on it are the controls. After a round is revealed the rival card appears at the same size: wide
screens show both side by side, phones switch between them with tabs or a swipe. Arena adds the ability
and hint buttons under the card. Safe-area insets, vertical scrolling, and 44px minimum action heights
are supported.

## Motion and accessibility

The emblem, ambient background, and card reveals use short CSS animations.
`prefers-reduced-motion` disables nonessential animation. Every action is keyboard
operable, focus rings remain visible, status changes use live regions, and text
labels accompany every visual status.

## Asset policy

No licensed artwork, sound, font, or official logo is bundled. Procedural card
illustrations and Web Audio synthesized interface tones are original fallbacks.