import {
    IsEnum,
    IsString,
    IsArray,
    IsOptional,
    IsNotEmpty,
} from "class-validator";

export enum SourceType {
    publication = "publication",
    scenario = "scenario",
    edit = "edit",
    external = "external",
}

export class CreateApprovalRequestDto {
    @IsEnum(SourceType)
    sourceType!: SourceType;

    @IsString()
    @IsNotEmpty()
    sourceId!: string;

    @IsString()
    @IsNotEmpty()
    title!: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsArray()
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    reviewerUserIds!: string[];
}
