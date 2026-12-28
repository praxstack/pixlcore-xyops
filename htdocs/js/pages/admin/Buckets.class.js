// Admin Page -- Storage Buckets Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Buckets = class Buckets extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'bu';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_buckets', 'edit_buckets', 'delete_buckets')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show bucket list
		app.setWindowTitle('bucket_list');
		app.setHeaderTitle('bucket_list');
		
		// this.loading();
		// app.api.post( 'app/get_buckets', copy_object(args), this.receive_buckets.bind(this) );
		
		// use buckets in app cache
		this.receive_buckets({
			code: 0,
			rows: app.buckets,
			list: { length: app.buckets.length }
		});
	}
	
	receive_buckets(resp) {
		// receive all buckets from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.buckets = resp.rows;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.storage_buckets;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .bucket_grid in responsive.css.
		var grid_opts = {
			id: 't_bu_buckets',
			rows: this.buckets,
			class: 'data_grid bucket_grid',
			grid_template_columns: 'min-content auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_buckets')) actions.push( `<button class="link" onClick="$P().edit_bucket(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_buckets')) actions.push( `<button class="link danger" onClick="$P().delete_bucket(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<div class="td_drag_handle" style="cursor:default">' + self.getFormCheckbox({
					checked: item.enabled,
					onChange: '$P().toggle_bucket_enabled(this,' + idx + ')'
				}) + '</div>',
				'<b>' + self.getNiceBucket(item, app.hasPrivilege('edit_buckets')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="' + self.getNiceDateTimeText(item.created) + '">' + self.getNiceDate(item.created) + '</span>',
				actions.join(' | ')
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_buckets', 'edit_buckets')) html += `<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_buckets')) html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_bucket}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	toggle_bucket_enabled(elem, idx) {
		// toggle bucket checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.buckets[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', 'alt_to_toggle', 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		app.api.post( 'app/update_bucket', item, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	do_new_from_list() {
		// start new bucket
		this.edit_bucket(-1);
	}
	
	edit_bucket(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Buckets?sub=edit&id=' + this.buckets[idx].id );
		else Nav.go( '#Buckets?sub=new' );
	}
	
	delete_bucket(idx) {
		// delete bucket from search results
		this.bucket = this.buckets[idx];
		this.show_delete_bucket_dialog();
	}
	
	go_history() {
		Nav.go( '#Buckets?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'bucket_list', 'bucket_revision_history' ]);
		app.setWindowTitle( config.ui.titles.bucket_revision_history );
		
		this.goRevisionHistory({
			activityType: 'buckets',
			itemKey: 'bucket',
			editPageID: 'Buckets',
			itemMenu: {
				label: '<i class="icon mdi mdi-pail-outline">&nbsp;</i>' + config.ui.labels.bucket_filter,
				options: [['', config.ui.menu_bits.any_bucket]].concat( app.buckets ),
				default_icon: 'pail-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new bucket
		var html = '';
		app.setWindowTitle('new_bucket');
		
		app.setHeaderNav([ 'bucket_list', 'new_bucket' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_storage_bucket;
			html += `<div class="box_subtitle"><a href="#Buckets?sub=list">${config.ui.links.back_to_bucket_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.bucket = {
			"id": "",
			"title": "",
			"enabled": true,
			"icon": "",
			"notes": ""
		};
		this.bucketData = {};
		this.bucketFiles = [];
		
		html += this.get_bucket_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_bucket_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_bucket()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_bucket}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		// MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_bu_icon') );
		// this.updateAddRemoveMe('#fe_bu_email');
		$('#fe_bu_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_bucket_edit() {
		// cancel editing bucket and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Buckets?sub=list' );
	}
	
	do_new_bucket(force) {
		// create new bucket
		app.clearError();
		var bucket = this.get_bucket_form_json();
		if (!bucket) return; // error
		
		this.bucket = bucket;
		
		Dialog.showProgress( 1.0, 'create_bucket' );
		app.api.post( 'app/create_bucket', { ...bucket, data: this.bucketData }, this.new_bucket_finish.bind(this) );
	}
	
	new_bucket_finish(resp) {
		// new bucket created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Buckets?sub=list');
		app.showMessage('success', 'bucket_created');
	}
	
	gosub_edit(args) {
		// edit bucket subpage
		this.loading();
		
		app.api.post( 'app/get_bucket', { id: args.id }, this.receive_bucket.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_bucket(resp) {
		// edit existing bucket
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.bucket = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.bucket.revision }) );
		}
		
		this.bucket = resp.bucket;
		this.bucketData = resp.data;
		this.bucketFiles = resp.files;
		
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_bucket, { title: this.bucket.title }) );
		
		app.setHeaderNav([
			'bucket_list',
			{ icon: this.bucket.icon || 'pail-outline', title: encode_entities(this.bucket.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_bucket_details;
			html += `<div class="box_subtitle"><a href="#Buckets?sub=list">${config.ui.links.back_to_bucket_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_bucket_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_bucket_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_bucket_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_bucket()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		// MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_bu_icon') );
		// this.updateAddRemoveMe('#fe_bu_email');
		this.setupBoxButtonFloater();
		this.setupUploader();
		this.setupEditTriggers();
		this.checkUserEditWarning('bucket');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var bucket = this.get_bucket_form_json();
		if (!bucket) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.bucket.name,
			dataType: 'bucket',
			api: this.args.id ? 'update_bucket' : 'create_bucket',
			data: bucket
		});
	}
	
	go_edit_history() {
		Nav.go( '#Buckets?sub=history&id=' + this.bucket.id );
	}
	
	do_save_bucket() {
		// save changes to bucket
		app.clearError();
		var bucket = this.get_bucket_form_json();
		if (!bucket) return; // error
		
		this.bucket = bucket;
		
		Dialog.showProgress( 1.0, 'save_bucket' );
		app.api.post( 'app/update_bucket', { ...bucket, data: this.bucketData }, this.save_bucket_finish.bind(this) );
	}
	
	save_bucket_finish(resp) {
		// bucket saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// flush local cache
		if (app.bucketMenuItemCache) delete app.bucketMenuItemCache[ this.bucket.id ];
		
		// Nav.go( 'Buckets?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'bucket_saved');
	}
	
	show_delete_bucket_dialog() {
		// show dialog confirming bucket delete action
		var self = this;
		var message = substitute(config.ui.messages.bucket_delete_confirm, { title: encode_entities(this.bucket.title) });
		
		Dialog.confirmDanger( 'delete_bucket', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_bucket' );
				app.api.post( 'app/delete_bucket', self.bucket, self.delete_bucket_finish.bind(self) );
			}
		} );
	}
	
	delete_bucket_finish(resp) {
		// finished deleting bucket
		app.cacheBust = hires_time_now();
		if (app.bucketMenuItemCache) delete app.bucketMenuItemCache[ this.bucket.id ];
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Buckets?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.bucket_deleted, { title: encode_entities(this.bucket.title) }) );
	}
	
	get_bucket_edit_html() {
		// get html for editing an bucket (or creating a new one)
		var html = '';
		var bucket = this.bucket;
		
		if (bucket.id) {
			// bucket id
			html += this.getFormRow({
				id: 'd_bu_id',
				content: this.getFormText({
					id: 'fe_bu_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: bucket.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_bu_title',
			content: this.getFormText({
				id: 'fe_bu_title',
				spellcheck: 'false',
				value: bucket.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_bu_enabled',
			content: this.getFormCheckbox({
				id: 'fe_bu_enabled',
				checked: bucket.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_bu_icon',
			content: this.getFormMenuSingle({
				id: 'fe_bu_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: bucket.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// data (json)
		html += this.getFormRow({
			id: 'd_bu_data',
			content: this.getFormTextarea({
				id: 'fe_bu_data',
				rows: 1,
				value: JSON.stringify(this.bucketData, null, "\t"),
				style: 'display:none'
			}) + `<div class="button small secondary" onClick="$P().edit_bucket_json()"><i class="mdi mdi-text-box-edit-outline">&nbsp;</i>${config.ui.buttons.edit_json}</div>`
		});
		
		// files
		html += this.getFormRow({
			id: 'd_bu_files',
			content: '<div id="d_bu_files_table">' + this.getBucketFileTable() + '</div>'
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_bu_notes',
			content: this.getFormTextarea({
				id: 'fe_bu_notes',
				rows: 5,
				value: bucket.notes
			})
		});
		
		return html;
	}
	
	renderBucketFileEditor() {
		// render bucket file editor
		var html = this.getBucketFileTable();
		this.div.find('#d_bu_files_table').html( html ).buttonize();
	}
	
	getBucketFileTable() {
		// get html for file table
		var self = this;
		var html = '';
		var rows = sort_by( this.bucketFiles, 'filename' ); // sort in place, so idx works below
		
		var add_link = this.bucket.id ?
			`<div class="button small secondary" onClick="$P().uploadBucketFiles()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i>${config.ui.buttons.upload_files}</div>` :
			config.ui.labels.no_bucket_files;
		
		if (!rows.length) return add_link;
		
		var targs = {
			id: 't_bu_files',
			rows: rows,
			class: 'data_grid bucket_file_grid',
			empty_msg: add_link,
			always_append_empty_msg: true
		};
		
		html += this.getCompactGrid(targs, function(file, idx) {
			var url = '/' + file.path;
			
			var actions = [];
			if (app.hasPrivilege('edit_buckets') && self.isEditableFile(file.filename)) actions.push( `<button class="link" onClick="$P().doEditBucketFile(${idx})"><b>${config.ui.links.edit}</b></button>` );
			actions.push( `<button class="link danger" onClick="$P().deleteBucketFile(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var nice_author = '';
			if (file.username) nice_author = self.getNiceUser(file.username, app.isAdmin());
			else if (file.job) nice_author = self.getNiceJob(file.job, true);
			else if (file.server) nice_author = self.getNiceServer(file.server, true);
			
			var tds = [
				'<b>' + self.getNiceFile(file.filename, url) + '</b>',
				// '<span class="monospace">' + file.id + '</span>',
				'<i class="mdi mdi-floppy">&nbsp;</i>' + get_text_from_bytes( file.size || 0 ),
				self.getRelativeDateTime(file.date),
				nice_author,
				actions.join(' | ')
			];
			
			// if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getCompactGrid
		
		return html;
	}
	
	isEditableFile(filename) {
		// Uploads replace by normalized filename. Only offer editing for names that
		// survive multipart parsing and the server's cleanFilename unchanged.
		if ((typeof filename != 'string') || /[^\w\-+., ()\[\]{}'"!&^%$#@*?~]/.test(filename) || filename.includes('%22')) return false;
		
		// Use the extension as a hint, then validate the downloaded bytes before editing.
		return /\.(txt|log|md|rtf|xml|dtd|json|jsonl|ndjson|yml|yaml|toml|ini|conf|cfg|cnf|env|sql|js|mjs|cjs|jsx|ts|tsx|py|pl|rb|go|rs|php|html|htm|css|c|h|cpp|hpp|sh|bash|zsh|ps1|bat|cmd|csv|tsv)$/i.test(filename);
	}
	
	async doEditBucketFile(idx) {
		// Load the original contents into the editor, then save by replacing the file.
		var bucket = this.bucket;
		var file = this.bucketFiles?.[idx];
		
		if (!bucket?.id || !file || !app.hasPrivilege('edit_buckets') || !this.isEditableFile(file.filename)) return;
		if (Dialog.active || CodeEditor.active) return;
		
		var url = '/' + file.path;
		var isCurrentBucket = () => this.active && (this.args.sub == 'edit') && (this.bucket === bucket);
		var max_size = 1024 * 1024 * 10;
		var size_error = substitute(config.ui.errors.bucket_file_editor_size, { size: get_text_from_bytes(max_size) });
		var binary_chars = /[\x00-\x08\x0b\x0e-\x1f\x7f]/;
		
		app.clearError();
		if (file.size > max_size) return app.doError(size_error);
		
		Dialog.showProgress( 1.0, 'fetch_file' );
		var text;
		try {
			var response = await window.fetch(url, {
				cache: 'no-store',
				signal: AbortSignal.timeout(config.api_timeout_ms || 10000)
			});
			if (!response.ok) throw new Error('HTTP ' + response.status);
			if (Number(response.headers.get('Content-Length')) > max_size) {
				await response.body.cancel();
				throw new Error(size_error);
			}
			text = await this.readBucketFileText(response.body, max_size, size_error);
			if (binary_chars.test(text)) throw new Error(config.ui.errors.bucket_file_binary);
		}
		catch (err) {
			if (isCurrentBucket()) app.doError('bucket_file_edit_failed', { error: encode_entities(err.message) });
			return;
		}
		finally {
			Dialog.hideProgress();
		}
		if (!isCurrentBucket()) return;
		
		// CodeMirror uses LF internally. Restore the original BOM and line ending on save.
		var bom = text.startsWith('\ufeff') ? '\ufeff' : '';
		if (bom) text = text.slice(1);
		var newline = text.match(/\r\n|\r|\n/)?.[0] || '\n';
		var original = text.replace(/\r\n?/g, '\n');
		// Always supply a format so the editor skips content detection for bucket files.
		var ext = file.filename.slice(file.filename.lastIndexOf('.') + 1);
		var mode = CodeMirror.findModeByExtension(ext);
		var format = mode && CodeMirror.modes[mode.mode] ? mode.mime : 'text/plain';
		var saving = false;
		
		this.editCodeAuto({
			title: substitute(config.ui.titles.edit_file, { filename: encode_entities(file.filename) }),
			code: original,
			format,
			button: ['floppy', config.ui.buttons.save_changes],
			no_hide: true,
			
			callback: async (value) => {
				if (saving || !isCurrentBucket()) return;
				if (!value.length) return app.doError('bucket_file_empty');
				if (binary_chars.test(value)) return app.doError('bucket_file_binary');
				if (value == original) return CodeEditor.hide();
				
				var blob = new Blob([bom + value.replace(/\n/g, newline)], { type: 'text/plain;charset=utf-8' });
				if (blob.size > max_size) return app.doError(size_error);
				if (blob.size > config.bucket_upload_settings.max_file_size) {
					return app.doError('bucket_file_upload_size');
				}
				
				// Block edits and repeated saves while the upload is in progress.
				saving = true;
				Dialog.showProgress( 1.0, 'save_file' );
				var result;
				try {
					result = await this.saveBucketFile(bucket.id, file.filename, blob);
				}
				catch (err) {
					if (isCurrentBucket()) app.doError('bucket_file_save_failed', { error: encode_entities(err.message) });
					return;
				}
				finally {
					Dialog.hideProgress();
					saving = false;
					if (!result && isCurrentBucket() && CodeEditor.active) this.editor.focus();
				}
				
				if (!isCurrentBucket()) return;
				CodeEditor.hide();
				this.bucketFiles = result.files;
				this.renderBucketFileEditor();
				app.showMessage('success', 'bucket_file_saved');
			}
		}); // editCodeAuto
	}
	
	async readBucketFileText(body, max_size, size_error) {
		// Enforce the byte cap as we read, even if a proxy omits Content-Length.
		// Keep the BOM for the caller and reject malformed UTF-8 instead of replacing it.
		var reader = body.getReader();
		var decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
		var text = '';
		var size = 0;
		try {
			do {
				var { done, value } = await reader.read();
				if (value) size += value.byteLength;
				if (size > max_size) throw new Error(size_error);
				try { text += decoder.decode(value, { stream: !done }); }
				catch (err) { throw new Error(config.ui.errors.bucket_file_invalid_utf8); }
			} while (!done);
		}
		catch (err) {
			await reader.cancel().catch(() => {});
			throw err;
		}
		finally {
			reader.releaseLock();
		}
		
		return text;
	}
	
	async saveBucketFile(id, filename, blob) {
		// The browser sets the multipart boundary and sends the same-origin session cookie.
		var form = new FormData();
		form.append('id', id);
		form.append('file1', blob, filename);
		
		var headers = {};
		if (app.csrf_token) headers['X-CSRF-Token'] = app.csrf_token;
		var response = await window.fetch(app.base_api_url + '/app/upload_bucket_files', {
			method: 'POST',
			headers,
			body: form,
			signal: AbortSignal.timeout(300000)
		});
		var result = await response.json().catch(() => null);
		if (!response.ok) throw new Error(result?.description || 'HTTP ' + response.status);
		if (result?.code !== 0 || !Array.isArray(result.files)) {
			throw new Error(result?.description || config.ui.errors.bucket_file_unexpected_upload);
		}
		return result;
	}
	
	setupUploader() {
		// setup upload system
		var settings = config.bucket_upload_settings;
		
		ZeroUpload.setURL( '/api/app/upload_bucket_files' );
		ZeroUpload.setMaxFiles( settings.max_files_per_bucket );
		ZeroUpload.setMaxBytes( settings.max_file_size );
		ZeroUpload.setFileTypes( settings.accepted_file_types );
		
		ZeroUpload.on('start', this.uploadStart.bind(this) );
		ZeroUpload.on('progress', this.uploadProgress.bind(this) );
		ZeroUpload.on('complete', this.uploadComplete.bind(this) );
		ZeroUpload.on('error', this.uploadError.bind(this) );
		
		ZeroUpload.init();
	}
	
	uploadBucketFiles() {
		// upload files using ZeroUpload (for progress, etc.)
		if (!this.bucket.id) return; // sanity
		
		ZeroUpload.chooseFiles({}, {
			csrf_token: app.csrf_token || '',
			bucket: this.bucket.id
		});
	}
	
	onDragDrop(files) {
		// intercept drag-drop event and upload files to bucket
		if (this.args.sub == 'edit') {
			ZeroUpload.upload( files, {}, {
				csrf_token: app.csrf_token || '',
				bucket: this.bucket.id
			} );
		}
		else this.doPrepImportFile( files[0] );
	}
	
	uploadStart(files, userData) {
		// upload has started
		Dialog.showProgress( 0.0, 'upload_files' );
		Debug.trace('bucket', "Upload started");
	}
	
	uploadProgress(progress) {
		// file(s) are on their way
		Dialog.showProgress( progress.amount );
		Debug.trace('bucket', "Upload progress: " + progress.pct);
	}
	
	uploadComplete(response, userData) {
		// upload has completed
		Dialog.hideProgress();
		Debug.trace('bucket', "Upload complete!", response.data);
		
		var data = null;
		try { data = JSON.parse( response.data ); }
		catch (err) {
			return app.doError('upload_json_parse_error', { error: encode_entities(String(err)) });
		}
		
		if (data && (data.code != 0)) {
			return app.doError('upload_failed', { error: encode_entities(String(data.description)) });
		}
		
		// update local copy
		this.bucketFiles = data.files;
		this.renderBucketFileEditor();
		this.triggerEditChange();
		
		app.showMessage('success', 'upload_completed');
	}
	
	uploadError(type, message, userData) {
		// upload error of some kind
		Dialog.hideProgress();
		app.doError('upload_failed', { error: encode_entities(String(message)) });
	}
	
	deleteBucketFile(idx) {
		// delete single file
		var self = this;
		var bucket = this.bucket;
		var file = this.bucketFiles[idx];
		var filename = encode_entities(file.filename);
		var message = substitute(config.ui.messages.bucket_file_delete_confirm, { filename });
		
		Dialog.confirmDanger( 'delete_file', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (!result) return;
			app.clearError();
			Dialog.showProgress( 1.0, 'delete_file' );
			
			app.api.post( 'app/delete_bucket_file', { id: bucket.id, path: file.path }, function(resp) {
				Dialog.hideProgress();
				app.showMessage('success', substitute(config.ui.messages.bucket_file_deleted, { filename }) );
				
				if (!self.active) return; // sanity
				
				self.bucketFiles.splice( idx, 1 );
				self.renderBucketFileEditor();
				self.triggerEditChange();
			} ); // api.post
		} ); // confirm
	}
	
	edit_bucket_json() {
		// popup json editor for test dialog
		var self = this;
		
		this.editCodeAuto({
			title: config.ui.titles.edit_bucket_json,
			code: $('#fe_bu_data').val(), 
			format: 'json',
			callback: function(new_value) {
				$('#fe_bu_data').val( new_value );
				self.triggerEditChange();
			}
		});
	}
	
	get_bucket_form_json() {
		// get api key elements from form, used for new or edit
		var bucket = this.bucket;
		
		bucket.title = $('#fe_bu_title').val().trim();
		bucket.enabled = $('#fe_bu_enabled').is(':checked') ? true : false;
		bucket.icon = $('#fe_bu_icon').val();
		bucket.notes = $('#fe_bu_notes').val();
		
		try {
			this.bucketData = JSON.parse( $('#fe_bu_data').val() );
		}
		catch (err) {
			return app.doError('bucket_data_parse_error', { error: encode_entities(String(err)) });
		}
		if (!this.bucketData || (typeof(this.bucketData) != 'object')) {
			return app.doError('bucket_data_type');
		}
		
		if (!bucket.title.length) {
			return app.badField('#fe_bu_title');
		}
		
		return bucket;
	}
	
	onDataUpdate(key, data) {
		// refresh list if buckets were updated
		if ((key == 'buckets') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		
		delete this.bucket;
		delete this.bucketData;
		delete this.bucketFiles;
		
		return true;
	}
	
};
