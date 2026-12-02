import { Component, type OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { StateService } from '../../services/state-service/state.service';
import { DccFunction, PersistentEngine } from '../types';
import { DataService } from '../../services/data-service/data.service';
import { ICON_DIRECTIVES } from '../../ui/icons';
import { ManualParsingService } from '../../services/manual-parsing-service/manual-parsing.service';
import { SettingsService } from '../../services/settings-service/settings.service';

@Component({
    selector: 'app-engine-editor',
    imports: [FormsModule, ...ICON_DIRECTIVES],
    templateUrl: './engine-editor.component.html',
    styleUrl: './engine-editor.component.css',
})
export class EngineEditorComponent implements OnInit {
    private stateService = inject(StateService);
    private dataService = inject(DataService);
    private manualParsingService = inject(ManualParsingService);
    protected readonly settingsService = inject(SettingsService);

    public engine = signal<PersistentEngine>(new PersistentEngine());

    public tagInput = '';

    public numberOfFunctions = signal(0);

    ngOnInit(): void {
        const engine = this.stateService.editingEngine();
        if (engine == null) {
            console.error('EngineEditorComponent loaded with a null value in stateService.editingEngine()');
            return;
        }
        const draft = engine.clone();
        this.engine.set(draft);
        this.numberOfFunctions.set(draft.functions.length);
    }

    async saveAndUse() {
        await this.save();

        const draft = this.engine();
        const activeEngine = this.stateService
            .activeEngines()
            .find((e) => e.id === draft.id);

        if (!activeEngine) {
            this.stateService.activateEngine(draft.clone());
        }
    }

    async save() {
        const draft = this.engine();
        draft.lastModified = new Date();
        const existingEngine = await this.dataService.getEngine(draft.id);
        if (existingEngine) {
            existingEngine.updateWith(draft);
            await this.dataService.addOrUpdateEngine(existingEngine);

            const activeEngine = this.stateService
                .activeEngines()
                .find((e) => e instanceof PersistentEngine && e.id === existingEngine.id) as PersistentEngine | undefined;
            if (activeEngine) {
                const updatedActive = activeEngine.clone().updateWith(existingEngine);
                this.stateService.updateActiveEngine(updatedActive);
            }
        } else {
            await this.dataService.addOrUpdateEngine(draft);
        }
        this.stateService.editingEngine.set(null);
    }

    cancel() {
        this.stateService.editingEngine.set(null);
    }

    addTag() {
        const trimmed = this.tagInput.trim();
        if (trimmed === '') return;
        this.engine.update((current) => {
            const updated = current.clone();
            updated.tags.push(trimmed);
            return updated;
        });
        this.tagInput = '';
    }

    removeTag(tag: string) {
        this.engine.update((current) => {
            const updated = current.clone();
            const index = updated.tags.indexOf(tag);
            if (index > -1) {
                updated.tags.splice(index, 1);
            }
            return updated;
        });
    }

    handleTagInputKeypress(event: KeyboardEvent) {
        if (event.key === 'Enter') {
            this.addTag();
        }
    }

    handleFunctionNumberChange() {
        const targetCount = this.numberOfFunctions();
        this.engine.update((current) => {
            const updated = current.clone();
            const difference = updated.functions.length - targetCount;
            if (difference > 0) {
                updated.functions.splice(targetCount, difference);
            } else if (difference < 0) {
                for (let i = 0; i < -difference; i++) {
                    updated.functions.push(DccFunction.create(updated.functions.length));
                }
            }
            return updated;
        });
    }

    addFunction() {
        this.numberOfFunctions.update((n) => n + 1);
        this.handleFunctionNumberChange();
    }

    removeFunction() {
        this.numberOfFunctions.update((n) => n - 1);
        this.handleFunctionNumberChange();
    }

    async importFunctionPdf() {
        const pickerOpts: OpenFilePickerOptions = {
            types: [
                {
                    description: '.pdf',
                    accept: {
                        'application/pdf': ['.pdf'],
                    },
                },
            ],
            excludeAcceptAllOption: true,
            multiple: false,
        };

        const fileHandlers = await window.showOpenFilePicker(pickerOpts);
        if (fileHandlers.length > 0) {
            const fileHandler = fileHandlers[0];
            const file = await fileHandler.getFile();

            const result = await this.manualParsingService.parseManual(file);

            if (result instanceof Error) {
                console.error('Error parsing manual:', result.message);
                return;
            }

            this.engine.update((current) => {
                const updated = current.clone();
                const highestFunctionNumber = Math.max(...result.map((f) => f.number), 0);

                if (updated.functions.length < highestFunctionNumber + 1) {
                    for (let i = updated.functions.length; i <= highestFunctionNumber; i++) {
                        updated.functions.push(DccFunction.create(i));
                    }
                }
                for (const parsedFunction of result) {
                    const existingFunction = updated.functions.find((f) => f.number === parsedFunction.number);
                    if (existingFunction) {
                        existingFunction.description = parsedFunction.description;
                    }
                }
                return updated;
            });
            this.numberOfFunctions.set(this.engine().functions.length);
        }
    }
}
