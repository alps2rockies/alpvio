<script lang="ts">
	interface Props {
		id: string;
		label: string;
		/** The value, its name and its color, in order. The one for "blur" is a pattern. */
		colors: (readonly [value: string, name: string, color: string])[];
		value: string | undefined;
		onchange: (value: string) => void;
	}
	let { id, label, colors, value, onchange }: Props = $props();

	const step = $derived(Math.max(0, colors.findIndex(([x]) => x === value)));

	// Equal blocks inside of a thin line. The pattern can only be the first one.
	const track = $derived.by(() => {
		const at = (i: number) => `${(i / colors.length) * 100}%`;
		const blocks = colors.map(([, , color], i) => `${color || 'transparent'} ${at(i)} ${at(i + 1)}`);
		const pattern = [
			'radial-gradient(circle at 30% 30%, #f9a8d4, transparent 60%)',
			'radial-gradient(circle at 75% 70%, #60a5fa, #6d28d9)'
		].map((x) => `${x} 1px center / calc(${at(1)} - 1px) 1.3rem no-repeat`);
		return [
			...(colors[0][2] ? [] : pattern),
			`linear-gradient(to right, ${blocks.join(', ')}) center / calc(100% - 2px) 1.3rem no-repeat`,
			'linear-gradient(#888, #888) center / 100% calc(1.3rem + 2px) no-repeat'
		].join(', ');
	});
</script>

<label class="flex items-center gap-3">
	<span class="w-[5.2rem] flex-none">{label}</span>
	<span class="colors">
		<input
			{id}
			class="color-slider"
			type="range"
			min="0"
			max={colors.length - 1}
			style="--track: {track}; --count: {colors.length}"
			value={step}
			title={colors[step][1]}
			aria-valuetext={colors[step][1]}
			oninput={(event) => onchange(colors[event.currentTarget.valueAsNumber][0])}
		/>
	</span>
</label>

<style>
	/* Each step is on its color, because the frame that moves is as wide as one block */
	.colors {
		flex: 1;
		min-width: 0;
		container-type: inline-size;
		--contrast-color: #ffffff;
	}
	:global([data-tone='light']) .colors {
		--contrast-color: #000000;
	}
	/* The id wins over the other sliders of the menu */
	:global(#quick-settings) .color-slider.color-slider {
		display: block;
		appearance: none;
		width: 100%;
		height: 2.1rem;
		background: var(--track);
		cursor: pointer;
	}
	:global(#quick-settings) .color-slider.color-slider::-webkit-slider-thumb {
		appearance: none;
		box-sizing: border-box;
		width: calc(100cqw / var(--count));
		height: 1.9rem;
		border: 3px solid var(--panel-text-color);
		border-radius: 0.35rem;
		background: transparent;
		box-shadow:
			0 0 0 1px var(--panel-color),
			inset 0 0 0 1px var(--panel-color);
	}
	:global(#quick-settings) .color-slider.color-slider::-moz-range-thumb {
		box-sizing: border-box;
		width: calc(100cqw / var(--count));
		height: 1.9rem;
		border: 3px solid var(--panel-text-color);
		border-radius: 0.35rem;
		background: transparent;
		box-shadow:
			0 0 0 1px var(--panel-color),
			inset 0 0 0 1px var(--panel-color);
	}
	@media (pointer: coarse) {
		:global(#quick-settings) .color-slider.color-slider {
			height: 2.75rem;
		}
	}
</style>
