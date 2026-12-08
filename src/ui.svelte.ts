// The few things about the chrome that pages change: whether the tree drawer is open on a
// narrow screen, which of the editor's two panes a narrow screen shows, and whether there is a
// tree to open at all.

export type Ui = {
	readonly tree: boolean
	readonly hasTree: boolean
	/** The id of the drawer's own element: what the toggle controls, and where focus goes when it opens. */
	readonly drawer: string
	/** On a narrow screen the form and the preview share one pane; this says which is in front. */
	readonly preview: boolean
	setTree(open: boolean): void
	toggleTree(): void
	setPreview(show: boolean): void
	/**
	 * Says that the page showing now has a list in a drawer of that id. Returns the function that
	 * says it no longer has.
	 */
	showTree(id: string): () => void
}

export function createUi(): Ui {
	const ui = $state({ tree: false, hasTree: false, drawer: '', preview: false })
	return {
		get tree(): boolean {
			return ui.tree
		},
		get hasTree(): boolean {
			return ui.hasTree
		},
		get preview(): boolean {
			return ui.preview
		},
		get drawer(): string {
			return ui.drawer
		},
		setTree(open) {
			ui.tree = open
		},
		setPreview(show) {
			ui.preview = show
		},
		toggleTree() {
			ui.tree = !ui.tree
		},
		showTree(id) {
			ui.hasTree = true
			ui.drawer = id
			return () => {
				ui.hasTree = false
				ui.tree = false
			}
		},
	}
}
