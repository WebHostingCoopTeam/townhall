{{- define "townhall.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- define "townhall.fullname" -}}
{{- if .Values.fullnameOverride }}{{ .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}{{ printf "%s-%s" .Release.Name (include "townhall.name" .) | trunc 63 | trimSuffix "-" }}{{ end }}
{{- end }}
{{- define "townhall.labels" -}}
app.kubernetes.io/name: {{ include "townhall.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version }}
{{- end }}
{{- define "townhall.selectorLabels" -}}
app.kubernetes.io/name: {{ include "townhall.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- define "townhall.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}{{ default (include "townhall.fullname" .) .Values.serviceAccount.name }}
{{- else }}{{ default "default" .Values.serviceAccount.name }}{{ end }}
{{- end }}
{{- define "townhall.secretName" -}}
{{- if .Values.existingSecret }}{{ .Values.existingSecret }}
{{- else }}{{ include "townhall.fullname" . }}{{ end }}
{{- end }}
